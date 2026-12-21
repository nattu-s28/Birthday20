// Personalise the experience here, or share a link like  ?name=Aisha
const param = new URLSearchParams(window.location.search).get('name')

export const CONFIG = {
  name: param || 'Someone Special',
  message:
    'Every year with you is a gift. May this one be soft, golden and full of the people who love you most.',
  wishMessage: 'Your wish is in the candlelight now. May it find its way to you.',
}
