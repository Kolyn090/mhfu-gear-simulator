#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

// Usage:
// node generate-skills-pdf.js <mhfu-db directory> [output.pdf]

const { DB_DIRECTORY } = require('./dotenv');

const root = path.resolve(__dirname, '..', DB_DIRECTORY);

const output = path.resolve(
    __dirname,
    '../assets',
    process.argv[2] || 'mhfu-skills.pdf'
);

fs.mkdirSync(path.dirname(output), { recursive: true });

// 1 = original palette; smaller = darker.
const DARKEN = 0.72;

const palette = {
    white:  '#858585',
    gray:   '#737373',
    red:    '#e04444',
    yellow: '#b68a00',
    blue:   '#3675db',
    green:  '#32964c',
    purple: '#9855c5',
    orange: '#d87524',
    pink:   '#d45591',
    sky:    '#299bc0'
};

const fallback = '#444444';
const negative = '#922b2b';

// ============================================================
// Load local database
// ============================================================

function readJSON(filename, preferred) {
    for (const relative of [preferred, filename].filter(Boolean)) {
        const file = path.join(root, relative);

        if (fs.existsSync(file)) {
            return JSON.parse(fs.readFileSync(file, 'utf8'));
        }
    }

    const matches = [];

    function walk(dir) {
        for (const entry of fs.readdirSync(dir, {
            withFileTypes: true
        })) {
            if (
                entry.name.startsWith('.') ||
                entry.name === 'node_modules'
            ) continue;

            const file = path.join(dir, entry.name);

            if (entry.isDirectory()) {
                walk(file);
            } else if (
                entry.isFile() &&
                entry.name === filename
            ) {
                matches.push(file);
            }
        }
    }

    walk(root);

    if (matches.length !== 1) {
        throw new Error(
            `Expected one ${filename} in ${root}; ` +
            `found ${matches.length}: ${matches.join(', ')}`
        );
    }

    return JSON.parse(fs.readFileSync(matches[0], 'utf8'));
}

const skills = readJSON(
    'skills.json',
    'Gameplay/skills.json'
);

const decorations = readJSON(
    'decorations.json',
    'Armors/decorations.json'
);

const items = readJSON('items.json');

// ============================================================
// Decoration-based skill colors
// ============================================================

function darken(hex) {
    return '#' + hex.slice(1).match(/../g).map(value =>
        Math.round(parseInt(value, 16) * DARKEN)
            .toString(16)
            .padStart(2, '0')
    ).join('');
}

const itemsByName = new Map(
    items.map(item => [item.name, item])
);

const votes = new Map();

for (const decoration of decorations) {
    const color = itemsByName.get(decoration.name)?.color;

    if (!palette[color]) {
        console.warn(
            `Missing/unknown item color: ${decoration.name}`
        );
        continue;
    }

    for (const skill of decoration['skill-points']) {
        // Only consider positive skill contributions.
        if (skill.points <= 0) continue;

        if (!votes.has(skill.name)) {
            votes.set(skill.name, new Map());
        }

        const counts = votes.get(skill.name);

        counts.set(
            color,
            (counts.get(color) || 0) + 1
        );
    }
}

// ============================================================
// Group activated skills by skill tree
// ============================================================

const groupsByName = new Map();

for (const skill of skills) {
    const name = skill['skill-point'];

    if (!groupsByName.has(name)) {
        groupsByName.set(name, {
            name,
            skills: []
        });
    }

    groupsByName.get(name).skills.push(skill);
}

const groups = [...groupsByName.values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'en')
);

for (const group of groups) {
    const colors = [...(votes.get(group.name) || [])].sort(
        (a, b) =>
            b[1] - a[1] ||
            a[0].localeCompare(b[0])
    );

    // Select the most common decoration color.
    // Resolve ties alphabetically.
    group.color = colors.length
        ? darken(palette[colors[0][0]])
        : fallback;

    if (!colors.length) {
        console.warn(`No decoration color: ${group.name}`);
    } else if (colors.length > 1) {
        console.warn(
            `Multiple colors: ${group.name}: ` +
            `${JSON.stringify(colors)}; ` +
            `selected ${colors[0][0]}`
        );
    }

    group.skills.sort((a, b) => b.points - a.points);
}

console.log(
    `${groups.length} skill trees, ` +
    `${skills.length} activated skills`
);

if (process.argv.includes('--check-data')) {
    process.exit(0);
}

// ============================================================
// PDF configuration
// ============================================================

const PDFDocument = require('pdfkit');

const doc = new PDFDocument({
    size: 'LETTER',
    layout: 'landscape',
    margin: 0,
    autoFirstPage: false,
    info: {
        Title: 'MHFU - Skills & Required Points'
    }
});

doc.addPage();

const margin = 15;
const gutter = 9;
const top = 42;
const bottom = 15;

const availableHeight = doc.page.height - top - bottom;

// ============================================================
// Balanced column partitioning
// ============================================================

// Minimize the tallest column without splitting skill trees.

function partition(heights, count) {
    const n = heights.length;
    const sums = [0];

    for (const h of heights) {
        sums.push(sums.at(-1) + h);
    }

    const dp = Array.from(
        { length: count + 1 },
        () => Array(n + 1).fill(Infinity)
    );

    const prev = Array.from(
        { length: count + 1 },
        () => Array(n + 1).fill(-1)
    );

    dp[0][0] = 0;

    for (let c = 1; c <= count; c++) {
        for (let end = c; end <= n; end++) {
            for (let start = c - 1; start < end; start++) {
                const cost = Math.max(
                    dp[c - 1][start],
                    sums[end] - sums[start]
                );

                if (cost < dp[c][end]) {
                    dp[c][end] = cost;
                    prev[c][end] = start;
                }
            }
        }
    }

    const columns = [];
    let end = n;

    for (let c = count; c > 0; c--) {
        const start = prev[c][end];

        columns.unshift(groups.slice(start, end));

        end = start;
    }

    return {
        columns,
        height: dp[count][n]
    };
}

// ============================================================
// Automatically optimize single-page layout
// ============================================================

function chooseLayout() {
    let best;

    for (
        let count = 3;
        count <= Math.min(7, groups.length);
        count++
    ) {
        const width = (
            doc.page.width -
            2 * margin -
            (count - 1) * gutter
        ) / count;

        for (let size = 11; size >= 4; size -= 0.1) {
            const row = size * 1.16;
            const heading = size * 1.32;
            const gap = size * 0.32;
            const pointWidth = size * 2.8;

            doc.font('Helvetica').fontSize(size);

            const fitsNames = groups.every(group =>
                group.skills.every(skill =>
                    doc.widthOfString(skill.name.trim()) <=
                    width - pointWidth - 3
                )
            );

            doc.font('Helvetica-Bold').fontSize(size * 1.08);

            if (
                !fitsNames ||
                groups.some(group =>
                    doc.widthOfString(group.name) > width
                )
            ) continue;

            const plan = partition(
                groups.map(group =>
                    heading + group.skills.length * row + gap
                ),
                count
            );

            if (plan.height <= availableHeight) {
                if (!best || size > best.size) {
                    best = {
                        ...plan,
                        width,
                        size,
                        row,
                        heading,
                        gap,
                        pointWidth
                    };
                }

                break;
            }
        }
    }

    if (!best) {
        throw new Error(
            'Cannot fit all skills on one page ' +
            'at the minimum font size.'
        );
    }

    return best;
}

const layout = chooseLayout();

// ============================================================
// Generate PDF
// ============================================================

const stream = fs.createWriteStream(output);

doc.pipe(stream);

// Title
doc.font('Helvetica-Bold')
    .fontSize(16)
    .fillColor('#222222')
    .text(
        'MHFU — Skills & Required Points',
        margin,
        12,
        { lineBreak: false }
    );

// Skill count
doc.font('Helvetica')
    .fontSize(8)
    .fillColor('#555555')
    .text(
        `${groups.length} trees  /  ${skills.length} skills`,
        margin,
        18,
        {
            width: doc.page.width - 2 * margin,
            align: 'right',
            lineBreak: false
        }
    );

// Header separator
doc.moveTo(margin, 34)
    .lineTo(doc.page.width - margin, 34)
    .lineWidth(0.5)
    .stroke('#aaaaaa');

// Render columns
layout.columns.forEach((column, index) => {
    const x = margin + index * (layout.width + gutter);

    let y = top;

    for (const group of column) {
        // Skill tree heading
        doc.font('Helvetica-Bold')
            .fontSize(layout.size * 1.08)
            .fillColor(group.color)
            .text(group.name, x, y, {
                lineBreak: false
            });

        y += layout.heading;

        for (const skill of group.skills) {
            const points = skill.points > 0
                ? `+${skill.points}`
                : String(skill.points);

            // Activated skill name
            doc.font('Helvetica')
                .fontSize(layout.size)
                .fillColor(group.color)
                .text(skill.name.trim(), x + 2, y, {
                    lineBreak: false
                });

            // Required points
            doc.fillColor(
                skill.points < 0
                    ? negative
                    : group.color
            ).text(
                points,
                x + layout.width - layout.pointWidth,
                y,
                {
                    width: layout.pointWidth,
                    align: 'right',
                    lineBreak: false
                }
            );

            y += layout.row;
        }

        y += layout.gap;
    }
});

doc.end();

stream.on('finish', () => {
    console.log(
        `Created ${output} ` +
        `(${layout.columns.length} columns, ` +
        `${layout.size.toFixed(1)} pt)`
    );
});

stream.on('error', error => {
    console.error(error);
    process.exitCode = 1;
});
