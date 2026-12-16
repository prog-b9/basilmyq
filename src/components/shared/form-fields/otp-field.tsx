"use client";

import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Controller, useFormContext } from "react-hook-form";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

import { FieldWrapper, type BaseFieldProps } from "./field-wrapper";

type OtpFieldProps = BaseFieldProps & {
  length: number;
  /** Fires once every slot is filled — typically submits the form. */
  onComplete?: () => void;
};

/**
 * A one-time code, one slot per digit. Digits read left to right in both
 * languages, so the slots are pinned LTR inside an RTL page.
 */
export function OtpField({ length, onComplete, ...base }: OtpFieldProps) {
  const { control } = useFormContext();

  return (
    <FieldWrapper {...base}>
      {({ id, invalid }) => (
        <Controller
          control={control}
          name={base.name}
          render={({ field }) => (
            <div dir="ltr" className="flex justify-center">
              <InputOTP
                id={id}
                maxLength={length}
                pattern={REGEXP_ONLY_DIGITS}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                disabled={base.disabled}
                aria-invalid={invalid}
                value={typeof field.value === "string" ? field.value : ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                onComplete={onComplete}
              >
                <InputOTPGroup>
                  {Array.from({ length }, (_, index) => (
                    <InputOTPSlot key={index} index={index} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
          )}
        />
      )}
    </FieldWrapper>
  );
}
