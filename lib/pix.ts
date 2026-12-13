// Gera o payload "Pix Copia e Cola" (BR Code / EMV) a partir da chave Pix do
// profissional — sem gateway, sem custo, só o padrão público do Banco Central.
function tlv(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`
}

function crc16(payload: string): string {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1)
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

function sanitize(s: string, max: number): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, max) || 'NA'
}

export function buildPixPayload(opts: {
  pixKey: string
  merchantName: string
  merchantCity?: string
  amount?: number
  txid?: string
  description?: string
}): string {
  const merchantAccountInfo = tlv('00', 'br.gov.bcb.pix') + tlv('01', opts.pixKey.trim())
    + (opts.description ? tlv('02', sanitize(opts.description, 40)) : '')

  let payload =
    tlv('00', '01') +
    tlv('26', merchantAccountInfo) +
    tlv('52', '0000') +
    tlv('53', '986') +
    (opts.amount ? tlv('54', opts.amount.toFixed(2)) : '') +
    tlv('58', 'BR') +
    tlv('59', sanitize(opts.merchantName, 25)) +
    tlv('60', sanitize(opts.merchantCity || 'BRASIL', 15)) +
    tlv('62', tlv('05', (opts.txid || '***').slice(0, 25)))

  payload += '6304'
  return payload + crc16(payload)
}
