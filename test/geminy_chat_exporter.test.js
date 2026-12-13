const {
  sanitizeFilename,
  getChatTitle,
  normalizeText,
  domToMarkdown,
  findScrollContainer,
  selectMessageNodes,
  mergeMessageBatch,
} = require('../geminy_chat_exporter');

describe('geminy_chat_exporter functions', () => {
  test('sanitizeFilename removes illegal characters', () => {
    const name = 'test?file:*path';
    const result = sanitizeFilename(name);
    expect(result).toBe('testfilepath');
  });

  test('sanitizeFilename collapses whitespace', () => {
    const name = '  hello   world\n\n';
    const result = sanitizeFilename(name);
    expect(result).toBe('hello world');
  });

  test('sanitizeFilename limit length', () => {
    const long = 'a'.repeat(300);
    const result = sanitizeFilename(long);
    expect(result.length).toBeLessThanOrEqual(200);
  });

  test('domToMarkdown returns correct formatting for simple node', () => {
    const div = document.createElement('div');
    div.innerHTML = '<p>Hello <b>world</b></p>';
    const result = domToMarkdown(div);
    expect(result).toBe('Hello **world**');
  });

  test('domToMarkdown handles heading', () => {
    const div = document.createElement('div');
    div.innerHTML = '<h1>Title</h1>';
    const result = domToMarkdown(div);
    expect(result).toMatch(/# Title/);
  });

  const turn = text => {
    const el = document.createElement('message-loop-item');
    el.textContent = text;
    return el;
  };

  test('selectMessageNodes drops a wrapper that contains other matches', () => {
    const wrapper = document.createElement('div');
    wrapper.className = 'conversation-container';
    wrapper.appendChild(turn('inner'));
    document.body.appendChild(wrapper);
    const nodes = selectMessageNodes(document);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].textContent).toBe('inner');
    wrapper.remove();
  });

  test('mergeMessageBatch prepends earlier turns and dedupes overlap', () => {
    const harvested = [turn('turn 3'), turn('turn 4')];
    // Scrolled up: turn 3 still rendered, turns 1-2 newly loaded above it.
    const visible = [turn('turn 1'), turn('turn 2'), turn('turn 3')];
    const merged = mergeMessageBatch(harvested, visible);
    expect(merged.map(n => n.textContent)).toEqual(
      ['turn 1', 'turn 2', 'turn 3', 'turn 4']
    );
  });

  test('findScrollContainer finds the scrollable ancestor of a message, not <main>', () => {
    const main = document.createElement('main');
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    Object.defineProperty(scroller, 'scrollHeight', { value: 5000, configurable: true });
    Object.defineProperty(scroller, 'clientHeight', { value: 800, configurable: true });
    scroller.appendChild(turn('hello'));
    main.appendChild(scroller);
    document.body.appendChild(main);

    expect(findScrollContainer()).toBe(scroller);
    main.remove();
  });

  test('getChatTitle falls back to document title', () => {
    document.title = 'My Chat - Gemini';
    const title = getChatTitle();
    expect(title).toBe('My Chat');
  });
});
