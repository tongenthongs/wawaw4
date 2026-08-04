import fs from 'fs';

let code = fs.readFileSync('src/context/AppContext.tsx', 'utf8');

code = code.replace(
/  const sendMessage = async \(orderId: string, messageText: string, mediaUrl\?: string, mediaType\?: 'IMAGE' \| 'VIDEO'\) => \{/g,
`  const sendMessage = async (orderId: string, messageText: string, mediaUrl?: string, mediaType?: 'IMAGE' | 'VIDEO') => {
    if (!checkRateLimit()) {
      alert('Rate limit terlampaui. Harap tunggu 3 detik.');
      return;
    }`
);

code = code.replace(
/  const createOrder = async \(orderData: Omit<GameOrder, 'id' \| 'created' \| 'updated'>\) => \{/g,
`  const createOrder = async (orderData: Omit<GameOrder, 'id' | 'created' | 'updated'>) => {
    if (!checkRateLimit()) {
      alert('Rate limit terlampaui. Harap tunggu sebentar.');
      return;
    }`
);

fs.writeFileSync('src/context/AppContext.tsx', code, 'utf8');
