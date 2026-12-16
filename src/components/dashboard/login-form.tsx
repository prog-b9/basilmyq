"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  OtpField,
  TextField,
  applyFieldErrors,
} from "@/components/shared/form-fields";
import { useZodLocale } from "@/components/shared/zod-locale-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { OTP_LENGTH } from "@/lib/constants";
import {
  type RequestOtpInput,
  type VerifyOtpInput,
  requestOtpSchema,
  verifyOtpSchema,
} from "@/lib/validations/auth";
import { requestOtp, verifyOtp } from "@/server/actions/auth";

/**
 * Two steps on one card: the email, then the code that was mailed to it.
 * Both forms run the same Zod schemas as their Server Actions.
 */
export function LoginForm() {
  // Validation messages follow the active language.
  useZodLocale();
  const t = useTranslations("Login");
  const [email, setEmail] = useState<string | null>(null);

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>
          {email
            ? t("codeStepDescription", { email, length: OTP_LENGTH })
            : t("emailStepDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {email ? (
          <CodeStep email={email} onChangeEmail={() => setEmail(null)} />
        ) : (
          <EmailStep onCodeRequested={setEmail} />
        )}
      </CardContent>
    </Card>
  );
}

function EmailStep({
  onCodeRequested,
}: {
  onCodeRequested: (email: string) => void;
}) {
  const t = useTranslations("Login");
  const [isPending, startTransition] = useTransition();

  const form = useForm<RequestOtpInput>({
    resolver: zodResolver(requestOtpSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await requestOtp(values);

      if (result.ok) {
        toast.success(result.message);
        onCodeRequested(values.email);
        return;
      }

      applyFieldErrors(form, result.fieldErrors);
      if (result.message) toast.error(result.message);
    });
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <TextField
            name="email"
            label={t("email")}
            type="email"
            dir="ltr"
            autoComplete="email"
            disabled={isPending}
          />

          <SubmitButton
            pending={isPending}
            label={t("sendCode")}
            pendingLabel={t("sendingCode")}
          />

          <Button variant="ghost" size="sm" asChild>
            <Link href="/">{t("backToSite")}</Link>
          </Button>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}

function CodeStep({
  email,
  onChangeEmail,
}: {
  email: string;
  onChangeEmail: () => void;
}) {
  const t = useTranslations("Login");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isResending, startResend] = useTransition();

  const form = useForm<VerifyOtpInput>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { email, code: "" },
  });

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await verifyOtp(values);

      if (result.ok) {
        toast.success(result.message);
        // The session cookie arrived with the action's response.
        router.replace("/dashboard");
        return;
      }

      applyFieldErrors(form, result.fieldErrors);
      form.setValue("code", "");
      if (result.message) toast.error(result.message);
    });
  });

  const resend = () => {
    startResend(async () => {
      const result = await requestOtp({ email });
      form.setValue("code", "");

      if (result.ok) toast.success(result.message);
      else if (result.message) toast.error(result.message);
    });
  };

  const busy = isPending || isResending;

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <OtpField
            name="code"
            label={t("code")}
            length={OTP_LENGTH}
            disabled={busy}
            onComplete={() => void onSubmit()}
          />

          <SubmitButton
            pending={isPending}
            label={t("verify")}
            pendingLabel={t("verifying")}
            disabled={isResending}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={onChangeEmail}
            >
              {t("changeEmail")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={resend}
            >
              {isResending ? (
                <LoaderCircleIcon className="size-4 animate-spin" />
              ) : null}
              {t("resend")}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}

function SubmitButton({
  pending,
  label,
  pendingLabel,
  disabled = false,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  disabled?: boolean;
}) {
  return (
    <Button type="submit" disabled={pending || disabled}>
      {pending ? (
        <>
          <LoaderCircleIcon className="size-4 animate-spin" />
          {pendingLabel}
        </>
      ) : (
        label
      )}
    </Button>
  );
}
