import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const script = fs.readFileSync(new URL('../web-editor/script.js', import.meta.url), 'utf8');

function loadTreeView() {
    const document = {
        readyState: 'loading',
        addEventListener() {},
        getElementById() { return null; },
        createElement(tagName) {
            return {
                tagName,
                className: '',
                style: {},
                children: [],
                innerHTML: '',
                classList: { add() {}, remove() {} },
                addEventListener() {},
                appendChild(child) {
                    this.children.push(child);
                    return child;
                },
                querySelector() { return null; },
                querySelectorAll() { return []; }
            };
        }
    };
    const context = vm.createContext({
        console,
        document,
        window: { addEventListener() {} }
    });
    vm.runInContext(script, context, { filename: 'web-editor/script.js' });
    return context.createTreeView;
}

function renderedHtml(node) {
    return [node.innerHTML, ...node.children.map(renderedHtml)].join('');
}

test('tree view escapes HTML in JSON keys and string values', () => {
    const createTreeView = loadTreeView();
    const payload = '<img src=x onerror="globalThis.__xss=1">';
    const tree = createTreeView({ [payload]: payload }, 'root');
    const html = renderedHtml(tree);

    assert.doesNotMatch(html, /<img\b/i);
    assert.match(html, /&lt;img src=x onerror=&quot;globalThis\.__xss=1&quot;&gt;/);
});

test('tree view keeps rendering normal keys and values', () => {
    const createTreeView = loadTreeView();
    const html = renderedHtml(createTreeView({ name: 'Luna TV', count: 2 }, 'root'));

    assert.match(html, /<span class="tree-key">name:<\/span>/);
    assert.match(html, /<span class="tree-value string-value">(?:&quot;|")Luna TV(?:&quot;|")<\/span>/);
    assert.match(html, /<span class="tree-key">count:<\/span>/);
    assert.match(html, /<span class="tree-value number-value">2<\/span>/);
});