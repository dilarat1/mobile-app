// Expo web export ikon fontlarını dist/assets/node_modules altına koyar.
// Birçok hosting (Firebase dahil) "node_modules" içeren yolları yüklemediği için
// bu klasörü dist/assets/vendor olarak taşır ve JS paketindeki yolları günceller.
const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, '..', 'dist');
const fromDir = path.join(distDir, 'assets', 'node_modules');
const toDir = path.join(distDir, 'assets', 'vendor');

if (!fs.existsSync(fromDir)) {
  console.log('fix-web-assets: assets/node_modules yok, atlandı.');
  process.exit(0);
}

fs.rmSync(toDir, { recursive: true, force: true });
fs.renameSync(fromDir, toDir);

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(js|html|css|json)$/.test(entry.name)) {
      const src = fs.readFileSync(full, 'utf8');
      if (src.includes('/assets/node_modules/')) {
        fs.writeFileSync(full, src.split('/assets/node_modules/').join('/assets/vendor/'));
        console.log('fix-web-assets: güncellendi ->', path.relative(distDir, full));
      }
    }
  }
}
walk(distDir);
console.log('fix-web-assets: tamam.');
