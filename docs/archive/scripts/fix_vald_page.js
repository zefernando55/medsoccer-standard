const fs = require('fs');
const file = '/Users/fernandorodriguezlopez/Library/Mobile Documents/com~apple~CloudDocs/Proyectos App/Medsoccer Pro/app/(dashboard)/assessments/vald/page.tsx';
let content = fs.readFileSync(file, 'utf8');
content = content.replace('.limit(500)', '.limit(2500)');
fs.writeFileSync(file, content);
