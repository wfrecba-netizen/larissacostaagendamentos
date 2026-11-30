/**
 * Integração com a API oficial do WhatsApp (Meta Cloud API).
 *
 * Para mensagens que a profissional/o sistema inicia (confirmação,
 * cancelamento, lembrete), a Meta exige o uso de um "template" de
 * mensagem pré-aprovado — não é permitido enviar texto livre fora de
 * uma janela de 24h em que o cliente mandou mensagem primeiro.
 *
 * Os templates usados aqui (ver nomes abaixo) precisam ser criados e
 * aprovados no Meta Business Manager antes de funcionar. O guia de
 * configuração (README.md) explica o texto sugerido para cada um.
 */

const GRAPH_API_VERSION = "v21.0";

function getConfig() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  return { phoneNumberId, token, configured: Boolean(phoneNumberId && token) };
}

type SendResult = { ok: boolean; skipped?: boolean; error?: string };

async function callGraphApi(phoneNumberId: string, token: string, body: unknown): Promise<SendResult> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      }
    );

    if (!res.ok) {
      const errorBody = await res.text();
      console.error("Falha ao enviar WhatsApp:", res.status, errorBody);
      return { ok: false, error: errorBody };
    }

    return { ok: true };
  } catch (err) {
    console.error("Erro de rede ao enviar WhatsApp:", err);
    return { ok: false, error: String(err) };
  }
}

/**
 * Envia um template de mensagem para um número de telefone.
 * `to` deve estar no formato internacional sem símbolos, ex: "5581999998888".
 * `templateName` é o nome exato do template aprovado no Meta Business Manager.
 * `bodyParams` são os textos que substituem {{1}}, {{2}}, ... no template.
 */
export async function sendWhatsAppTemplate(
  to: string,
  templateName: string,
  bodyParams: string[],
  languageCode = "pt_BR"
): Promise<SendResult> {
  const { phoneNumberId, token, configured } = getConfig();

  if (!configured) {
    console.warn(
      `[WhatsApp não configurado] Pularia envio do template "${templateName}" para ${to}`
    );
    return { ok: true, skipped: true };
  }

  return callGraphApi(phoneNumberId!, token!, {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        {
          type: "body",
          parameters: bodyParams.map((text) => ({ type: "text", text }))
        }
      ]
    }
  });
}

/**
 * Envia texto livre. Só funciona se o destinatário mandou mensagem nas
 * últimas 24h (janela de atendimento) — por isso é usado só nas
 * respostas do webhook, nunca para iniciar contato.
 */
export async function sendWhatsAppText(to: string, text: string): Promise<SendResult> {
  const { phoneNumberId, token, configured } = getConfig();

  if (!configured) {
    console.warn(`[WhatsApp não configurado] Pularia envio de texto para ${to}: ${text}`);
    return { ok: true, skipped: true };
  }

  return callGraphApi(phoneNumberId!, token!, {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body: text }
  });
}

export function formatBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatDateBR(isoDate: string) {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}
