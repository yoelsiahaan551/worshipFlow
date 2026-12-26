const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const { rcedit } = await import('rcedit');
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const icoPath = path.join(__dirname, 'icon.ico');
  console.log(`[afterPack] Embedding Worshell icon into ${exePath}...`);
  await rcedit(exePath, {
    icon: icoPath,
    'version-string': {
      CompanyName: 'Yoel Siahaan — Worshell Multimedia',
      FileDescription: 'Worshell Multimedia — Aplikasi Presentasi Ibadah Gereja',
      ProductName: 'Worshell',
      OriginalFilename: 'Worshell.exe',
    },
  });
  console.log('[afterPack] Worshell icon embedded successfully!');
};
