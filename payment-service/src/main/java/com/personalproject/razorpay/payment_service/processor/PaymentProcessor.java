package com.personalproject.razorpay.payment_service.processor;


import com.personalproject.razorpay.common_lib.dto.PaymentProcessorRequest;
import com.personalproject.razorpay.common_lib.dto.PaymentProcessorResponse;

public interface PaymentProcessor {

    PaymentProcessorResponse charge(PaymentProcessorRequest request);

}
