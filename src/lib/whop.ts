export function whopCheckoutUrl(productId: string, userId: string, email: string): string {
  const params = new URLSearchParams({
    "metadata[user_id]": userId,
    "prefill[email]": email,
  });
  return `https://whop.com/checkout/${productId}?${params}`;
}
