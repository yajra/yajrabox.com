const tools = document.querySelector('.project-tools');
const filters = Array.from(tools.querySelectorAll('[data-filter]'));
const input = tools.querySelector('input');
const status = document.querySelector('.directory [role="status"]');
const empty = document.querySelector('.no-projects');
const projects = Array.from(document.querySelectorAll('[data-project]'), element => ({
    element,
    group: element.dataset.group,
    text: [element.dataset.project, element.querySelector('h2').textContent, element.querySelector('p').textContent]
        .join(' ').toLowerCase(),
}));

function updateProjects() {
    const selected = filters.find(button => button.getAttribute('aria-pressed') === 'true').dataset.filter;
    const words = input.value.trim().toLowerCase().split(/\s+/);
    const counts = new Map([['', 0]]);
    let visible = 0;
    for (const { element, group, text } of projects) {
        const match = words.every(word => text.includes(word));
        if (match) {
            counts.set('', counts.get('') + 1);
            counts.set(group, (counts.get(group) ?? 0) + 1);
        }
        const show = match && (!selected || selected === group);
        element.hidden = !show;
        if (show) visible++;
        else element.querySelector('details[open]')?.removeAttribute('open');
    }
    for (const button of filters) {
        button.querySelector('span').textContent = counts.get(button.dataset.filter) ?? 0;
    }
    empty.hidden = visible > 0;
    status.textContent = `${visible} ${visible === 1 ? 'project' : 'projects'} found`;
}

for (const button of filters) {
    button.addEventListener('click', () => {
        for (const item of filters) item.setAttribute('aria-pressed', String(item === button));
        updateProjects();
    });
}
input.addEventListener('input', updateProjects);
empty.querySelector('button').addEventListener('click', () => {
    input.value = '';
    filters[0].click();
    input.focus();
});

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
    if (event.defaultPrevented || event.target.closest('input, textarea, [contenteditable]')) return;
    if (event.key === '/' || (event.key === 'k' && (event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        input.focus();
        input.select();
    }
});
