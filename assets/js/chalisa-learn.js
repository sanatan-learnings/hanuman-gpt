// Keep the chapter menu compact on smaller screens; native details remains keyboard accessible.
document.addEventListener('DOMContentLoaded', () => {
    const desktop = window.matchMedia('(min-width: 900px)');
    document.querySelectorAll('.learning-toc').forEach(menu => { menu.open = desktop.matches; });
    // The guide and its verse references are English; preserve that choice within the guide.
    document.querySelectorAll('.learning-page a[href^="/"]').forEach(link => {
        const url = new URL(link.getAttribute('href'), window.location.origin);
        url.searchParams.set('lang', 'en');
        link.setAttribute('href', url.pathname + url.search + url.hash);
    });
});
