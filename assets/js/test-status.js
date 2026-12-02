// Test status page: reads test-status.json (written by reporters/status-reporter.ts)
(function () {
  'use strict';

  const STATUS_TEXT = {
    passed: 'Passed',
    failed: 'Failed',
    flaky: 'Passed on retry',
    skipped: 'Skipped',
  };

  const RUN_LABEL = {
    passed: 'Passing',
    failed: 'Failing',
    timedout: 'Timed out',
    interrupted: 'Interrupted',
  };

  const $ = (selector) => document.querySelector(selector);

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const icon = (name) => {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    const use = document.createElementNS(svgNS, 'use');
    use.setAttribute('href', `#icon-${name}`);
    svg.appendChild(use);
    return svg;
  };

  const listJoin = (items) => new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(items);

  const formatDuration = (ms) => {
    const seconds = Math.max(1, Math.round(ms / 1000));
    const minutes = Math.floor(seconds / 60);
    return minutes ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
  };

  const formatDate = (date) =>
    new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);

  const timeAgo = (date) => {
    const seconds = Math.round((date.getTime() - Date.now()) / 1000);
    const format = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' });
    if (Math.abs(seconds) < 60) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return format.format(hours, 'hour');
    return format.format(Math.round(hours / 24), 'day');
  };

  // One line of the "Run details" list, styled like the contact details on the CV
  const metaItem = (iconName, content) => {
    const item = el('li', 'contact-list__item');
    const iconBox = el('span', 'contact-list__icon');
    iconBox.setAttribute('aria-hidden', 'true');
    iconBox.appendChild(icon(iconName));
    item.append(iconBox, content);
    return item;
  };

  const link = (href, text) => {
    const a = el('a', '', text);
    a.href = href;
    return a;
  };

  const pip = (status, label) => {
    const node = el('span', `status-pip status-pip--${status}`);
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
    return node;
  };

  const notesFor = (test, projects) => {
    const failed = new Map();
    const flaky = [];
    for (const project of projects) {
      const cell = test.results[project.id];
      if (!cell) continue;
      if (cell.status === 'failed') {
        const reason = cell.error || 'no error message';
        if (!failed.has(reason)) failed.set(reason, []);
        failed.get(reason).push(project.label);
      } else if (cell.status === 'flaky') {
        flaky.push(project.label);
      }
    }
    const notes = [];
    for (const [reason, browsers] of failed) {
      notes.push({ type: 'failed', text: `Failed in ${listJoin(browsers)}: ${reason}` });
    }
    if (flaky.length) {
      notes.push({ type: 'flaky', text: `Passed on retry in ${listJoin(flaky)}` });
    }
    return notes;
  };

  const renderGroup = (group, projects) => {
    const wrapper = el('div', 'status-group');
    wrapper.appendChild(el('h3', 'subheading', group.title));

    const table = el('table', 'status-table');
    const headRow = el('tr');
    headRow.appendChild(el('th', 'status-table__test-heading', 'Test'));
    for (const project of projects) headRow.appendChild(el('th', '', project.label));
    headRow.querySelectorAll('th').forEach((th) => th.setAttribute('scope', 'col'));
    table.appendChild(el('thead')).appendChild(headRow);

    const body = el('tbody');
    for (const test of group.tests) {
      const row = el('tr');
      const title = el('th', 'status-table__test');
      title.setAttribute('scope', 'row');
      title.appendChild(el('span', 'status-table__title', test.title));
      for (const note of notesFor(test, projects)) {
        title.appendChild(
          el('span', `status-table__note status-table__note--${note.type}`, note.text),
        );
      }
      row.appendChild(title);

      for (const project of projects) {
        const cell = test.results[project.id];
        const td = el('td');
        if (cell) {
          const text = STATUS_TEXT[cell.status] || cell.status;
          const p = pip(cell.status, text);
          p.title = `${project.label}: ${text.toLowerCase()} (${formatDuration(cell.durationMs)})`;
          td.appendChild(p);
        } else {
          td.appendChild(pip('none', 'Not run'));
        }
        td.appendChild(el('span', 'status-table__browser', project.label));
        row.appendChild(td);
      }
      body.appendChild(row);
    }
    table.appendChild(body);
    wrapper.appendChild(table);
    return wrapper;
  };

  const render = (data) => {
    const { totals, projects, groups } = data;
    const ran = totals.total - totals.skipped;
    const passed = totals.passed + totals.flaky;
    const healthy = data.status === 'passed' && totals.failed === 0;

    // Summary callout
    $('[data-status-label]').textContent = RUN_LABEL[data.status] || 'Failing';
    $('[data-status-highlight]').classList.toggle('status-highlight--failed', !healthy);
    $('[data-status-headline]').textContent = ran
      ? `${passed} of ${ran} checks passed`
      : 'No checks ran';
    const counts = $('[data-status-counts]');
    // Only what the headline doesn't already say
    const chips = [
      ['failed', `${totals.failed} failed`, totals.failed],
      ['flaky', `${totals.flaky} passed on retry`, totals.flaky],
      ['skipped', `${totals.skipped} skipped`, totals.skipped],
    ];
    for (const [status, text, count] of chips) {
      if (!count) continue;
      const chip = el('li', 'status-counts__item');
      const marker = el('span', `status-pip status-pip--${status}`);
      marker.setAttribute('aria-hidden', 'true');
      chip.append(marker, text);
      counts.appendChild(chip);
    }

    // Run details
    const meta = $('[data-status-meta]');
    const ranAt = new Date(data.generatedAt);
    const when = el('span');
    const time = el('time', '', formatDate(ranAt));
    time.dateTime = data.generatedAt;
    when.append('Ran ', time, ' ', el('span', 'status-meta__muted', `(${timeAgo(ranAt)})`));
    meta.appendChild(metaItem('clock', when));
    meta.appendChild(metaItem('timer', el('span', '', `Took ${formatDuration(data.durationMs)}`)));
    if (data.commit) {
      const commit = el('span', '', 'Commit ');
      const short = data.commit.slice(0, 7);
      commit.appendChild(data.commitUrl ? link(data.commitUrl, short) : el('code', '', short));
      meta.appendChild(metaItem('commit', commit));
    }
    if (data.runUrl) {
      meta.appendChild(metaItem('link', link(data.runUrl, 'Full run on GitHub')));
    }

    // Results tables, one per test group
    const groupsContainer = $('[data-status-groups]');
    for (const group of groups) groupsContainer.appendChild(renderGroup(group, projects));

    $('[data-status-summary]').hidden = false;
    $('[data-status-results]').hidden = false;
  };

  const showEmpty = () => {
    $('[data-status-summary]').hidden = true;
    $('[data-status-results]').hidden = true;
    $('[data-status-empty]').hidden = false;
  };

  fetch('test-status.json', { cache: 'no-store' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(render)
    .catch(showEmpty)
    .finally(() => {
      $('[data-status-loading]').hidden = true;
    });
})();
