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

// Ionicons fontunu doğrudan dist/ionicons.ttf olarak kopyala ve index.html içine @font-face ekle
const fontsDir = path.join(toDir, '@expo', 'vector-icons', 'build', 'vendor', 'react-native-vector-icons', 'Fonts');
if (fs.existsSync(fontsDir)) {
  const ionFile = fs.readdirSync(fontsDir).find((f) => f.startsWith('Ionicons.') && f.endsWith('.ttf'));
  if (ionFile) {
    fs.copyFileSync(path.join(fontsDir, ionFile), path.join(distDir, 'ionicons.ttf'));
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      let html = fs.readFileSync(indexPath, 'utf8');
      if (!html.includes('id="ionicons-font-fix"')) {
        html = html.replace(
          '</head>',
          '<style id="ionicons-font-fix">@font-face{font-family:"ionicons";src:url("/ionicons.ttf") format("truetype");font-display:block;}</style></head>'
        );
        fs.writeFileSync(indexPath, html);
      }
    }
    console.log('fix-web-assets: dist/ionicons.ttf ve index.html @font-face eklendi.');
  }
}

console.log('fix-web-assets: tamam.');
