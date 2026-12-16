const masthead = document.querySelector('.masthead');
const sidebar = document.querySelector('.guide-scroll');
const currentPage = sidebar.querySelector('a[aria-current="page"]');

// Scroll the relevant panel only. scrollIntoView would move the article as well.
function revealLink(panel, link) {
    if (!link.getClientRects().length || panel.scrollHeight <= panel.clientHeight) return;
    const bounds = panel.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > Math.min(bounds.bottom, innerHeight)) {
        panel.scrollTop += item.top - bounds.top - panel.clientHeight / 2;
    }
}

if (currentPage) {
    // A mobile sidebar has no dimensions until its menu opens.
    new ResizeObserver(() => revealLink(sidebar, currentPage)).observe(sidebar);
}

const outline = document.querySelector('.page-outline');
const sections = Array.from(document.querySelectorAll('.page-outline a'), link => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
})).filter(section => section.heading);

if (sections.length) {
    let active;
    const markSection = () => {
        const top = masthead.getBoundingClientRect().bottom + 32;
        const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
        const current = end ? sections.at(-1) : sections.findLast(section => section.heading.getBoundingClientRect().top <= top);
        if (current === active) return;
        active?.link.removeAttribute('aria-current');
        if (current) {
            current.link.setAttribute('aria-current', 'location');
            revealLink(outline, current.link);
        }
        active = current;
    };
    document.addEventListener('scroll', markSection, { passive: true });
    window.addEventListener('resize', markSection);
    markSection();
}

highlightSupportPolicyTable();

function highlightSupportPolicyTable() {
    const table = document.querySelector('.docs_main #support-policy ~ .table-scroll table');

    if (table) {
        const currentDate = new Date().valueOf();

        Array.from(table.rows).forEach((row, rowIndex) => {
            if (rowIndex > 0) {
                const cells = row.cells;
                const versionCell = cells[0];
                const bugDateCell = getCellDate(cells[cells.length - 2]);
                const securityDateCell = getCellDate(cells[cells.length - 1]);

                if (currentDate > securityDateCell) {
                    // End of life.
                    versionCell.classList.add('bg-red-500', 'support-policy-highlight');
                } else if ((currentDate <= securityDateCell) && (currentDate > bugDateCell)) {
                    // Security fixes only.
                    versionCell.classList.add('bg-orange-600', 'support-policy-highlight');
                }
            }
        });
    }
}

function getCellDate(cell) {
    return Date.parse(cell.innerHTML.replace(/(\d+)(st|nd|rd|th)/, '$1'));
}
