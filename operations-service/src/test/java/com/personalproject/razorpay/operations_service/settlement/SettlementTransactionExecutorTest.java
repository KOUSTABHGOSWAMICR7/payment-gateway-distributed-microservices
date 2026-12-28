package com.personalproject.razorpay.operations_service.settlement;

import com.personalproject.razorpay.common_lib.dto.PaymentSettlementView;
import com.personalproject.razorpay.common_lib.dto.SettlementBankDetails;
import com.personalproject.razorpay.common_lib.entity.Money;
import com.personalproject.razorpay.common_lib.enums.EventAggregateType;
import com.personalproject.razorpay.common_lib.enums.SettlementStatus;
import com.personalproject.razorpay.operations_service.entity.Settlement;
import com.personalproject.razorpay.operations_service.entity.SettlementPayment;
import com.personalproject.razorpay.operations_service.entity.SettlementPaymentId;
import com.personalproject.razorpay.operations_service.outbox.OutboxEventPublisher;
import com.personalproject.razorpay.operations_service.repository.SettlementPaymentRepository;
import com.personalproject.razorpay.operations_service.repository.SettlementRepository;
import com.personalproject.razorpay.operations_service.settlement.dto.BankTransferResult;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.AttributeOverrides;
import jakarta.persistence.Column;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SettlementTransactionExecutorTest {

    private final UUID merchantId = UUID.randomUUID();
    private final UUID settlementId = UUID.randomUUID();
    private final UUID paymentId = UUID.randomUUID();

    private final SettlementRepository settlements = mock(SettlementRepository.class);
    private final SettlementPaymentRepository links = mock(SettlementPaymentRepository.class);
    private final BankTransferProcessor bank = mock(BankTransferProcessor.class);
    private final OutboxEventPublisher outbox = mock(OutboxEventPublisher.class);
    private final SettlementIntegrationGateway gateway = mock(SettlementIntegrationGateway.class);
    private final SettlementTransactionExecutor executor =
            new SettlementTransactionExecutor(settlements, links, bank, outbox, gateway);

    @Test
    void savesTheSettlementBeforeTheBankAnswersThenAddsTheReference() {
        List<String> emptyAtFirstSave = new ArrayList<>();
        List<Settlement> saved = new ArrayList<>();
        when(settlements.save(any())).thenAnswer(call -> {
            Settlement settlement = call.getArgument(0);
            if (saved.isEmpty()) {
                emptyAtFirstSave.addAll(requiredButEmpty(settlement));
                settlement.setId(settlementId);
            }
            saved.add(settlement);
            return settlement;
        });
        when(gateway.findUnsettledCaptured(merchantId)).thenReturn(List.of(
                new PaymentSettlementView(paymentId, 100_000, 0, "INR"),
                new PaymentSettlementView(UUID.randomUUID(), 200_000, 0, "INR")));
        when(gateway.getSettlementBankDetails(merchantId))
                .thenReturn(new SettlementBankDetails("000111222333", "TEST0000001", "Demo Shop"));
        when(bank.initiate(any(), any(), any(), any(), any())).thenReturn(new BankTransferResult("TXN_1"));

        executor.processForMerchant(merchantId, LocalDate.now());

        assertEquals(List.of(), emptyAtFirstSave);
        Settlement last = saved.getLast();
        assertEquals(SettlementStatus.TRANSFER_PENDING, last.getStatus());
        assertEquals("TXN_1", last.getBankReference());
        assertEquals(300_000, last.getGrossAmount().getAmountUnits());
        assertEquals(6_000, last.getFeeAmount().getAmountUnits());
        assertEquals(1_080, last.getGstAmount().getAmountUnits());
        assertEquals(292_920, last.getNetAmount().getAmountUnits());
    }

    @Test
    void marksPaymentsSettledAndPublishesTheSettlementId() {
        Settlement settlement = Settlement.builder().id(settlementId).merchantId(merchantId)
                .netAmount(Money.inr(292_920))
                .status(SettlementStatus.TRANSFER_PENDING).build();
        when(settlements.findById(settlementId)).thenReturn(Optional.of(settlement));
        when(links.findBySettlement(settlement)).thenReturn(List.of(SettlementPayment.builder()
                .id(new SettlementPaymentId(settlementId, paymentId)).settlement(settlement).build()));

        executor.resolveTransfer(settlementId, null, null);

        assertEquals(SettlementStatus.PROCESSED, settlement.getStatus());
        verify(gateway).markSettled(List.of(paymentId));
        verify(outbox).publish(eq(EventAggregateType.SETTLEMENT), eq(settlementId), eq("SETTLEMENT_PROCESSED"),
                argThat((Map<String, Object> payload) -> settlementId.equals(payload.get("settlementId"))));
    }

    /** Fields the database refuses to store as null. */
    private static List<String> requiredButEmpty(Settlement settlement) throws IllegalAccessException {
        List<String> empty = new ArrayList<>();
        for (Field field : Settlement.class.getDeclaredFields()) {
            Column column = field.getAnnotation(Column.class);
            AttributeOverrides overrides = field.getAnnotation(AttributeOverrides.class);
            boolean required = column != null && !column.nullable();
            if (overrides != null) {
                for (AttributeOverride override : overrides.value()) required |= !override.column().nullable();
            }
            field.setAccessible(true);
            if (required && field.get(settlement) == null) empty.add(field.getName());
        }
        return empty;
    }
}
