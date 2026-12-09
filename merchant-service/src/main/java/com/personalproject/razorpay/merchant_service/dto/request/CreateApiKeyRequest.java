package com.personalproject.razorpay.merchant_service.dto.request;


import com.personalproject.razorpay.common_lib.enums.Environment;

public record CreateApiKeyRequest(
        Environment environment
) {
}
