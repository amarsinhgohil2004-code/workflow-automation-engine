function parseDescription(description) {
 const text = String(description || '').trim(); if (!text) throw new Error('Describe the trigger and at least one action.');
 const lower = text.toLowerCase(); const steps = []; const cond = lower.match(/(?:if\s+(?:its|it's|the\s+order)\s+(?:amount\s+)?(?:is\s+)?(?:over|greater\s+than)\s+\$?([\d.]+)|(?:if\s+)?order\.amount\s*>\s*\$?([\d.]+))/);
 if (cond) steps.push({ id: 'branch-1', type: 'BRANCH', config: { condition: { field: 'order.amount', operator: 'greater_than', value: Number(cond[1] || cond[2]) }, falseNextIndex: 'END' } });
 const wait = lower.match(/wait\s+(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)/);
 if (wait) { const unit = wait[2].startsWith('h') ? 'hours' : wait[2].startsWith('m') ? 'minutes' : 'seconds'; steps.push({ id: 'wait-1', type: 'WAIT', config: { duration: Number(wait[1]), unit } }); }
 if (/update|mark|set\s+(?:the\s+)?order/.test(lower)) steps.push({ id: 'task-1', type: 'RUN_TASK', config: { action: 'update_order_status', value: 'processed' } });
 if (/send|message|notify|follow.?up/.test(lower)) steps.push({ id: 'message-1', type: 'SEND_MESSAGE', config: { recipient: 'customer', content: 'Thanks for your order! We will follow up shortly.' } });
 if (!steps.length) throw new Error('I could not identify a supported wait, order update, message, or amount condition. Try “When a new order arrives, if its amount is over $500, wait 10 seconds, then send a follow-up message.”');
 return { name: text.length > 54 ? `${text.slice(0, 51)}...` : text, description: text, trigger: /manual|button/.test(lower) ? 'MANUAL' : 'NEW_ORDER', steps, isActive: true };
}
module.exports = { parseDescription };
