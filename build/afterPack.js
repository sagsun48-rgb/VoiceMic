// Встраивает иконку и сведения о версии в VoiceMic.exe (без Wine)
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'win32') return;
  const exePath = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, lang, ico.icons.map((i) => i.data));

  const vis = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const v = context.packager.appInfo.version.split('.').map(Number);
  for (const vi of vis) {
    for (const l of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(l, {
        ProductName: 'VoiceMic',
        FileDescription: 'VoiceMic — шумоподавление и смена голоса',
        CompanyName: 'VoiceMic',
        LegalCopyright: '© 2026 VoiceMic',
        OriginalFilename: 'VoiceMic.exe',
        InternalName: 'VoiceMic',
        FileVersion: context.packager.appInfo.version,
        ProductVersion: context.packager.appInfo.version
      });
    }
    vi.setFileVersion(v[0], v[1], v[2], 0);
    vi.setProductVersion(v[0], v[1], v[2], 0);
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • VoiceMic.exe: иконка и версия обновлены');
};
