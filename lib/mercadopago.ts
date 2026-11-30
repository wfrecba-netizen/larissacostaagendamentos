/**
 * Integração opcional com o Mercado Pago para cobrar o sinal (PIX).
 *
 * Enquanto MERCADOPAGO_ACCESS_TOKEN não estiver configurado no .env,
 * o agendamento funciona normalmente e o sinal fica marcado como
 * "a combinar com a profissional" — assim o site não trava enquanto
 * ela decide/configura a conta de pagamento.
 *
 * Quando configurar: crie uma conta em mercadopago.com.br, gere um
 * Access Token de produção em Suas integrações > Credenciais, e
 * coloque em MERCADOPAGO_ACCESS_TOKEN no .env / Vercel.
 */

export function isMercadoPagoConfigured() {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN);
}

type PixPaymentResult = {
  ok: boolean;
  paymentId?: string;
  qrCode?: string; // string "copia e cola" do PIX
  qrCodeBase64?: string; // imagem do QR code em base64
  error?: string;
};

/**
 * Cria uma cobrança PIX no valor do sinal, vinculada ao agendamento.
 * `amountCents` é o valor em centavos (ex: 2000 = R$ 20,00).
 */
export async function createPixPayment(params: {
  amountCents: number;
  description: string;
  appointmentId: string;
  payerName: string;
}): Promise<PixPaymentResult> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    return { ok: false, error: "Mercado Pago não configurado" };
  }

  try {
    const res = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": params.appointmentId
      },
      body: JSON.stringify({
        transaction_amount: Number((params.amountCents / 100).toFixed(2)),
        description: params.description,
        payment_method_id: "pix",
        external_reference: params.appointmentId,
        payer: {
          // Mercado Pago exige um e-mail; como não coletamos e-mail do
          // cliente, usamos um genérico — isso não afeta a cobrança PIX.
          email: "cliente@sem-email.studio",
          first_name: params.payerName
        }
      })
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("Erro ao criar pagamento PIX:", data);
      return { ok: false, error: JSON.stringify(data) };
    }

    const txData = data.point_of_interaction?.transaction_data;

    return {
      ok: true,
      paymentId: String(data.id),
      qrCode: txData?.qr_code,
      qrCodeBase64: txData?.qr_code_base64
    };
  } catch (err) {
    console.error("Erro de rede ao criar pagamento PIX:", err);
    return { ok: false, error: String(err) };
  }
}
