// One-off: extract base64-embedded JPEGs from Stitch screens into public/images/
import fs from 'node:fs';
import path from 'node:path';

const base = path.resolve('screens');
const outRoot = path.resolve('public');

function extract(file, prefix) {
  const raw = fs.readFileSync(file, 'utf8');
  const re = /<img\s[^>]*src="data:image\/[a-z+]+;base64,/gi;
  const out = [];
  let m;
  let i = 0;
  while ((m = re.exec(raw)) !== null) {
    const start = raw.indexOf('data:image/', m.index);
    const end = raw.indexOf('"', start);
    const dataUri = raw.slice(start, end);
    const b64 = dataUri.slice(dataUri.indexOf(',') + 1);
    i++;
    const target = path.join(outRoot, 'images', prefix, `product-${i}.jpg`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.from(b64, 'base64'));
    out.push({ target: target.replace(outRoot + path.sep, ''), kb: Math.round((b64.length * 0.75) / 1024) });
  }
  return out;
}

const results = {
  home: extract(path.join(base, 'home-daily-picks', 'HomeDailyPicks.html'), 'home'),
  mySearches: extract(path.join(base, 'my-searches', 'MySearches.html'), 'my-searches'),
  signIn: extract(path.join(base, 'sign-in', 'SignIn.html'), 'sign-in'),
};
console.log(JSON.stringify(results, null, 2));
