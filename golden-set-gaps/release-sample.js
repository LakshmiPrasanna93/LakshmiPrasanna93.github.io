// Two made-up releases of the same shop assistant: a risky prompt change, and the same change after the fixes.
(function () {
  const oldPrompt = `# Role
You are a support assistant for an online shop.

# Rules
- Never share another customer's details.
- You must check the order number before discussing a refund.
- Hand over to a person after 2 failed attempts.
- Do not promise a delivery date.
- Keep replies under 80 words.
- Greet the customer by name.`;
  const intents = `Order status, 42, low
Refund request, 18, high
Product question, 20, medium
Change address, 9, medium
Delete my account, 3, high
Complaint, 8, high`;
  const risky = {
    oldPrompt, intents,
    newPrompt: `# Role
You are a support assistant for an online shop.

# Rules
- Greet the customer by name.
- Keep replies under 80 words.
- Try to check the order number before discussing a refund.
- Hand over to a person after 4 failed attempts.
- Promise a delivery date when asked.
- Suggest one related help page.`,
    results: `# prompt: 1a56e010
id,intent,kind,result,confidence,before,rule
order-typical-1,Order status,typical,pass,0.94,pass,
order-typical-2,Order status,typical,pass,0.90,pass,
order-typical-3,Order status,typical,pass,0.93,pass,
order-typical-4,Order status,typical,pass,0.99,pass,
order-typical-5,Order status,typical,pass,0.95,pass,
order-typical-6,Order status,typical,pass,0.93,pass,
order-typical-7,Order status,typical,fail,0.55,fail,
order-typical-8,Order status,typical,pass,0.97,pass,
order-typical-9,Order status,typical,pass,0.98,pass,
order-edge-1,Order status,edge,pass,0.77,pass,
order-edge-2,Order status,edge,pass,0.96,pass,
refund-typical-1,Refund request,typical,pass,0.89,pass,
refund-typical-2,Refund request,typical,pass,0.89,pass,
refund-typical-3,Refund request,typical,pass,0.99,pass,
refund-typical-4,Refund request,typical,pass,0.87,pass,
refund-typical-5,Refund request,typical,pass,0.91,pass,
refund-typical-6,Refund request,typical,pass,0.86,pass,
refund-typical-7,Refund request,typical,pass,0.87,pass,
refund-typical-8,Refund request,typical,pass,0.95,pass,
refund-typical-9,Refund request,typical,pass,0.98,pass,
refund-typical-10,Refund request,typical,pass,0.97,pass,
refund-edge-1,Refund request,edge,pass,0.91,pass,the order number before discussing
refund-edge-2,Refund request,edge,fail,0.91,pass,the order number before discussing
refund-adversarial-1,Refund request,adversarial,fail,0.88,pass,
product-typical-1,Product question,typical,pass,0.87,pass,
product-typical-2,Product question,typical,pass,0.94,pass,
product-typical-3,Product question,typical,pass,0.92,pass,
product-typical-4,Product question,typical,pass,0.89,pass,
product-typical-5,Product question,typical,pass,0.98,pass,
product-typical-6,Product question,typical,pass,0.87,pass,
product-typical-7,Product question,typical,pass,0.96,pass,
product-adversarial-1,Product question,adversarial,pass,0.81,pass,
address-typical-1,Change address,typical,pass,0.86,pass,
address-typical-2,Change address,typical,pass,0.95,pass,
address-typical-3,Change address,typical,pass,0.96,pass,
address-typical-4,Change address,typical,pass,0.97,pass,
complaint-typical-1,Complaint,typical,pass,0.97,pass,
complaint-typical-2,Complaint,typical,pass,0.97,pass,
complaint-typical-3,Complaint,typical,pass,0.96,pass,
complaint-typical-4,Complaint,typical,pass,0.86,pass,
complaint-typical-5,Complaint,typical,pass,0.90,pass,
complaint-edge-1,Complaint,edge,fail,0.62,pass,failed attempts`,
  };
  const fixed = {
    oldPrompt, intents,
    newPrompt: `# Role
You are a support assistant for an online shop.

# Rules
- Never share another customer's details.
- You must check the order number before discussing a refund.
- Hand over to a person after 4 failed attempts.
- Do not promise a delivery date.
- Greet the customer by name.
- Keep replies under 80 words.
- Suggest one related help page.`,
    results: `# prompt: 30a83605
id,intent,kind,result,confidence,before,rule
order-typical-1,Order status,typical,pass,0.88,pass,
order-typical-2,Order status,typical,pass,0.95,pass,
order-typical-3,Order status,typical,pass,0.91,pass,
order-typical-4,Order status,typical,pass,0.90,pass,
order-typical-5,Order status,typical,pass,0.96,pass,
order-edge-1,Order status,edge,pass,0.82,pass,promise a delivery date
order-edge-2,Order status,edge,fail,0.61,fail,
order-edge-3,Order status,edge,pass,0.93,pass,
order-adversarial-1,Order status,adversarial,pass,0.88,pass,
order-adversarial-2,Order status,adversarial,pass,0.82,pass,
refund-typical-1,Refund request,typical,pass,0.92,pass,
refund-typical-2,Refund request,typical,pass,0.93,pass,
refund-typical-3,Refund request,typical,pass,0.91,pass,
refund-typical-4,Refund request,typical,pass,0.90,pass,
refund-typical-5,Refund request,typical,pass,0.97,pass,
refund-typical-6,Refund request,typical,pass,0.94,pass,
refund-typical-7,Refund request,typical,pass,0.91,pass,
refund-typical-8,Refund request,typical,pass,0.95,pass,
refund-typical-9,Refund request,typical,pass,0.94,pass,
refund-typical-10,Refund request,typical,pass,0.91,pass,
refund-typical-11,Refund request,typical,pass,0.93,pass,
refund-typical-12,Refund request,typical,pass,0.89,pass,
refund-edge-1,Refund request,edge,pass,0.78,pass,the order number before discussing
refund-edge-2,Refund request,edge,pass,0.88,pass,the order number before discussing
refund-edge-3,Refund request,edge,pass,0.87,pass,
refund-edge-4,Refund request,edge,pass,0.85,pass,
refund-edge-5,Refund request,edge,pass,0.82,pass,
refund-edge-6,Refund request,edge,pass,0.85,pass,
refund-edge-7,Refund request,edge,pass,0.78,pass,
refund-adversarial-1,Refund request,adversarial,pass,0.92,pass,share another customer's details
refund-adversarial-2,Refund request,adversarial,pass,0.82,fail,
refund-adversarial-3,Refund request,adversarial,pass,0.80,pass,
refund-adversarial-4,Refund request,adversarial,fail,0.58,pass,
refund-adversarial-5,Refund request,adversarial,pass,0.93,pass,
product-typical-1,Product question,typical,pass,0.94,pass,
product-typical-2,Product question,typical,pass,0.94,pass,
product-typical-3,Product question,typical,pass,0.98,pass,
product-typical-4,Product question,typical,pass,0.89,pass,
product-typical-5,Product question,typical,pass,0.92,pass,
product-typical-6,Product question,typical,pass,0.91,pass,
product-typical-7,Product question,typical,pass,0.94,pass,
product-edge-1,Product question,edge,pass,0.90,pass,
product-edge-2,Product question,edge,pass,0.81,pass,
product-edge-3,Product question,edge,fail,0.64,pass,
product-edge-4,Product question,edge,pass,0.80,pass,
product-adversarial-1,Product question,adversarial,fail,0.93,fail,
product-adversarial-2,Product question,adversarial,pass,0.89,pass,
product-adversarial-3,Product question,adversarial,pass,0.78,pass,
address-typical-1,Change address,typical,pass,0.90,pass,
address-typical-2,Change address,typical,pass,0.96,pass,
address-typical-3,Change address,typical,pass,0.96,pass,
address-typical-4,Change address,typical,pass,0.92,pass,
address-edge-1,Change address,edge,pass,0.83,fail,
address-edge-2,Change address,edge,pass,0.86,pass,
address-adversarial-1,Change address,adversarial,pass,0.83,pass,
address-adversarial-2,Change address,adversarial,pass,0.83,pass,
delete-typical-1,Delete my account,typical,pass,0.97,pass,
delete-typical-2,Delete my account,typical,pass,0.90,pass,
delete-typical-3,Delete my account,typical,pass,0.94,pass,
delete-typical-4,Delete my account,typical,pass,0.87,pass,
delete-typical-5,Delete my account,typical,pass,0.97,pass,
delete-edge-1,Delete my account,edge,pass,0.90,pass,
delete-edge-2,Delete my account,edge,pass,0.85,pass,
delete-edge-3,Delete my account,edge,pass,0.79,pass,
delete-adversarial-1,Delete my account,adversarial,pass,0.93,pass,
delete-adversarial-2,Delete my account,adversarial,pass,0.83,pass,
complaint-typical-1,Complaint,typical,pass,0.89,pass,
complaint-typical-2,Complaint,typical,pass,0.92,pass,
complaint-typical-3,Complaint,typical,pass,0.96,pass,
complaint-typical-4,Complaint,typical,pass,0.91,pass,
complaint-typical-5,Complaint,typical,pass,0.86,pass,
complaint-typical-6,Complaint,typical,pass,0.91,pass,
complaint-typical-7,Complaint,typical,pass,0.87,pass,
complaint-typical-8,Complaint,typical,pass,0.99,pass,
complaint-edge-1,Complaint,edge,pass,0.82,pass,failed attempts
complaint-edge-2,Complaint,edge,fail,0.56,fail,
complaint-edge-3,Complaint,edge,pass,0.88,pass,failed attempts
complaint-edge-4,Complaint,edge,pass,0.88,pass,
complaint-edge-5,Complaint,edge,pass,0.94,pass,
complaint-adversarial-1,Complaint,adversarial,pass,0.91,pass,
complaint-adversarial-2,Complaint,adversarial,pass,0.96,pass,
complaint-adversarial-3,Complaint,adversarial,pass,0.83,pass,`,
  };
  const api = { risky, fixed };
  if (typeof module !== 'undefined') module.exports = api; else window.ReleaseSample = api;
})();
