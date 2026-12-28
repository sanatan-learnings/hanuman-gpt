/* Present sourced Markdown comparison tables as paired, selectable cards. */
(() => {
    const heading = document.querySelector(
        '.learning-content #how-do-the-two-main-tellings-differ, .learning-content #how-do-the-two-tellings-differ'
    );
    if (!heading) return;
    const works = ['Valmiki Ramayana', 'Ramcharitmanas'];
    let node = heading.nextElementSibling;
    let cardNumber = 0;
    while (node && node.tagName !== 'H2') {
        const next = node.nextElementSibling;
        if (node.tagName === 'H3') node.classList.add('learning-comparison-group');
        if (node.tagName === 'TABLE') {
            const headers = [...node.querySelectorAll('thead th')];
            const rows = [...node.querySelectorAll('tbody tr')];
            // Unexpected tables remain readable in their original form.
            if (headers.length === 3 && works.every((work, index) => headers[index + 1].textContent.trim() === work)
                && rows.every(row => row.cells.length === 3)) {
                const cards = document.createDocumentFragment();
                for (const row of rows) {
                    const card = document.createElement('section');
                    card.className = 'learning-comparison';
                    const title = document.createElement('h4');
                    title.id = 'learning-comparison-' + (++cardNumber);
                    title.textContent = row.cells[0].textContent.trim();
                    card.setAttribute('aria-labelledby', title.id);
                    card.append(title);
                    const pair = document.createElement('div');
                    pair.className = 'learning-comparison-pair';
                    card.append(pair);
                    works.forEach((work, index) => {
                        const panel = document.createElement('div');
                        panel.className = 'learning-comparison-panel learning-comparison-' + (index === 0 ? 'valmiki' : 'manas');
                        const label = document.createElement('h5');
                        label.textContent = work;
                        panel.append(label);
                        let paragraph = document.createElement('p');
                        panel.append(paragraph);
                        for (const content of [...row.cells[index + 1].childNodes]) {
                            if (content.nodeName === 'BR') {
                                paragraph = document.createElement('p');
                                paragraph.className = 'learning-comparison-sources';
                                panel.append(paragraph);
                            } else {
                                paragraph.append(content);
                            }
                        }
                        pair.append(panel);
                    });
                    cards.append(card);
                }
                node.replaceWith(cards);
            }
        }
        node = next;
    }
})();
