const fs = require('fs');
const path = require('path');

const base = process.cwd();
const src = path.join(base, 'app', 'reports', '[format]', '[id]', 'page.tsx');
const formats = ['pdf', 'xl', 'ppt', 'doc'];

console.log('Source:', src);

if (!fs.existsSync(src)) {
    console.error('Source not found:', src);
    process.exit(1);
}

formats.forEach(f => {
    const destDir = path.join(base, 'app', 'reports', f, '[id]');
    if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
    }
    const destFile = path.join(destDir, 'page.tsx');
    fs.copyFileSync(src, destFile);
    console.log(`Copied from ${src} to ${destFile}`);
});
