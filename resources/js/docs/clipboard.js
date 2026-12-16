import ClipboardJS from 'clipboard/dist/clipboard';

// These icons must be inline to avoid rendering bugs.
const clipboardIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z"></path><path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z"></path></svg>`;
const clipboardCopiedIcon = `<svg fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"></path><path fill-rule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm9.707 5.707a1 1 0 00-1.414-1.414L9 12.586l-1.293-1.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path></svg>`;

document.querySelectorAll('#main-content pre code').forEach((code, key) => {
    const pre = code.closest('pre');
    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper';
    pre.replaceWith(wrapper);

    const button = document.createElement('button');
    button.type = 'button';
    button.id = `clipButton-${key}`;
    button.className = 'copyBtn';
    button.innerHTML = clipboardIcon;
    button.title = 'Copy to Clipboard';
    button.setAttribute('aria-label', button.title);
    code.id = `clipText-${key}`;
    button.dataset.clipboardTarget = '#' + code.id;
    wrapper.append(pre, button);
});

const clipboard = new ClipboardJS('.copyBtn');
clipboard.on('success', ({ trigger, clearSelection }) => {
    trigger.innerHTML = clipboardCopiedIcon;
    trigger.setAttribute('aria-label', 'Copied');
    clearSelection();
    setTimeout(() => {
        trigger.innerHTML = clipboardIcon;
        trigger.setAttribute('aria-label', trigger.title);
    }, 1500);
});
