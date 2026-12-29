/** Los WhatsApp que ya usó cada cuenta. Se guardan en este teléfono, no en el servidor. */
const MAX = 5;
const keyOf = (userId: string) => `malla:whatsapp:v1:${userId}`;

export function savedPhones(userId: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(keyOf(userId)) ?? '[]');
    return Array.isArray(list)
      ? list.filter((phone): phone is string => /^\d{10}$/.test(String(phone))).slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

const write = (userId: string, list: string[]) =>
  localStorage.setItem(keyOf(userId), JSON.stringify(list.slice(0, MAX)));

/** El último que se usó queda primero. */
export const rememberPhone = (userId: string, phone: string) =>
  write(userId, [phone, ...savedPhones(userId).filter((other) => other !== phone)]);
export const forgetPhone = (userId: string, phone: string) =>
  write(userId, savedPhones(userId).filter((other) => other !== phone));
export const forgetPhones = (userId: string) => localStorage.removeItem(keyOf(userId));

export const whatsappUrl = (phone: string, text: string) =>
  `https://wa.me/52${phone}?text=${encodeURIComponent(text)}`;
