export function dailyReflectionIndex(date, count) {
    if (!Number.isInteger(count) || count < 1) return 0;
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    return ((day % count) + count) % count;
}

// Manual navigation only: readers choose when to move to another teaching.
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-teaching-carousel]').forEach(carousel => {
        const slides = [...carousel.querySelectorAll('.home-teaching')];
        const controls = carousel.querySelector('.home-teachings-controls');
        if (slides.length < 2 || !controls) return;

        let current = 0;
        const show = index => {
            current = (index + slides.length) % slides.length;
            slides.forEach((slide, i) => { slide.hidden = i !== current; });
            carousel.querySelectorAll('[data-teaching-position]').forEach(position => {
                position.textContent = String(current + 1);
            });
        };

        carousel.querySelector('[data-teaching-previous]').addEventListener('click', () => show(current - 1));
        carousel.querySelector('[data-teaching-next]').addEventListener('click', () => show(current + 1));
        controls.addEventListener('keydown', event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            show(current + (event.key === 'ArrowRight' ? 1 : -1));
        });
        show(dailyReflectionIndex(new Date(), slides.length));
        const label = carousel.querySelector('[data-daily-reflection-label]');
        if (label) label.hidden = false;
        controls.hidden = false;
    });
});
