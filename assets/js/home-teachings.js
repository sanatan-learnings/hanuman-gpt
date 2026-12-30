export function dailyReflectionIndex(date, count) {
    if (!Number.isInteger(count) || count < 1) return 0;
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    return ((day % count) + count) % count;
}

// One thought per local day; the verse link opens the full reading.
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-daily-reflection]').forEach(card => {
        const thoughts = [...card.querySelectorAll('.home-teaching')];
        const current = dailyReflectionIndex(new Date(), thoughts.length);
        thoughts.forEach((thought, index) => { thought.hidden = index !== current; });
    });
});
