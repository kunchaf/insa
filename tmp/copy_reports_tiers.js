const fs = require('fs');
const path = require('path');

const base = process.cwd();
const src = path.join(base, 'app', 'reports', '[type]', '[id]', 'page.tsx');
const tiers = ['strategic', 'operational', 'tactical', 'human'];

console.log('Source:', src);

if (!fs.existsSync(src)) {
    console.error('Source not found:', src);
    process.exit(1);
}

tiers.forEach(t => {
    const destDir = path.join(base, 'app', 'reports', t, '[id]');
    if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
    }
    const destFile = path.join(destDir, 'page.tsx');
    fs.copyFileSync(src, destFile);
    console.log(`Copied from ${src} to ${destFile}`);
});
