const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, 'dist');

// Clean and recreate dist
if (fs.existsSync(dist)) {
  fs.rmSync(dist, { recursive: true });
}
fs.mkdirSync(dist);

// Copy individual web files
const files = ['index.html', 'style.css', 'app.js', 'pdf.js', 'pix.js'];
for (const file of files) {
  const src = path.join(__dirname, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(dist, file));
  }
}

// Copy assets directory
const assetsSrc = path.join(__dirname, 'assets');
const assetsDst = path.join(dist, 'assets');
if (fs.existsSync(assetsSrc)) {
  fs.mkdirSync(assetsDst, { recursive: true });
  for (const file of fs.readdirSync(assetsSrc)) {
    fs.copyFileSync(path.join(assetsSrc, file), path.join(assetsDst, file));
  }
}

console.log('Web assets copied to dist/');
