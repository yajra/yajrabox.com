const tools = document.querySelector('.project-tools');
const filters = Array.from(tools.querySelectorAll('[data-filter]'));
const topic = tools.querySelector('select');
const input = tools.querySelector('input');
const status = document.querySelector('.directory [role="status"]');
const empty = document.querySelector('.no-projects');
const projects = Array.from(document.querySelectorAll('[data-project]'), element => ({
    element,
    group: element.dataset.group,
    ecosystem: element.dataset.ecosystem,
    text: [
        element.dataset.project, element.dataset.ecosystem, element.dataset.group,
        element.querySelector('h2').textContent, element.querySelector('p').textContent,
        element.querySelector('.package-id')?.textContent,
    ].join(' ').toLowerCase(),
}));
const topics = new Map(projects.map(({ group }) => [group.toLowerCase(), group]));
const ecosystems = new Map(projects.map(({ ecosystem }) => [ecosystem.toLowerCase(), ecosystem]));
let selected = '';

function restoreFilters() {
    const params = new URLSearchParams(location.search);
    selected = ecosystems.get(params.get('lang')?.toLowerCase()) ?? '';
    topic.value = topics.get(params.get('topic')?.toLowerCase()) ?? '';
    updateProjects();
}

function updateProjects() {
    const words = input.value.trim().toLowerCase().split(/\s+/);
    const counts = new Map([['', 0]]);
    let visible = 0;
    for (const { element, group, ecosystem, text } of projects) {
        // Exact topics should agree with the dropdown. "ACL" is also a substring of "Oracle".
        const match = (!topic.value || topic.value === group) && words.every(word =>
            topics.has(word) ? topics.get(word) === group : text.includes(word)
        );
        if (match) {
            counts.set('', counts.get('') + 1);
            counts.set(ecosystem, (counts.get(ecosystem) ?? 0) + 1);
        }
        const show = match && (!selected || selected === ecosystem);
        element.hidden = !show;
        if (show) visible++;
        else element.querySelector('details[open]')?.removeAttribute('open');
    }
    for (const button of filters) {
        button.setAttribute('aria-pressed', String(button.dataset.filter === selected));
        button.querySelector('span').textContent = counts.get(button.dataset.filter) ?? 0;
    }
    empty.hidden = visible > 0;
    status.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'} found`;
}

// Share language and topic views without adding a history entry per click or exposing search text.
function applyFilters() {
    const url = new URL(location.href);
    for (const [key, value] of [['lang', selected], ['topic', topic.value]]) {
        if (value) url.searchParams.set(key, value.toLowerCase());
        else url.searchParams.delete(key);
    }
    history.replaceState(history.state, '', url);
    updateProjects();
}

for (const button of filters) {
    button.addEventListener('click', () => {
        selected = button.dataset.filter;
        applyFilters();
    });
}
topic.addEventListener('change', applyFilters);
input.addEventListener('input', updateProjects);
empty.querySelector('button').addEventListener('click', () => {
    input.value = '';
    topic.value = '';
    selected = '';
    applyFilters();
    input.focus();
});
restoreFilters();
window.addEventListener('popstate', restoreFilters);
// Browsers can restore form values after the page's scripts have run.
window.addEventListener('pageshow', () => requestAnimationFrame(restoreFilters));

function positionVersions(menu) {
    if (!menu?.open) return;
    const options = menu.querySelector('.options');
    const { top, bottom } = menu.getBoundingClientRect();
    const above = top - document.querySelector('.masthead').getBoundingClientRect().bottom;
    const below = window.innerHeight - bottom;
    const opensUp = below < options.scrollHeight + 12 && above > below;
    menu.classList.toggle('opens-up', opensUp);
    options.style.setProperty('--available', `${(opensUp ? above : below) - 12}px`);
}
for (const menu of document.querySelectorAll('.project-docs details')) {
    menu.addEventListener('toggle', () => positionVersions(menu));
}
window.addEventListener('resize', () => positionVersions(document.querySelector('.project-docs details[open]')));
document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.closest('input, select, textarea, [contenteditable]')) return;
    if (event.key === '/' || (event.key === 'k' && (event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        input.focus();
        input.select();
    }
});
