const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

const dir = path.join(__dirname, '../Web medsoccer Pro');
const files = ['index.html', 'aviso-legal.html', 'politica-privacidad.html', 'cookies.html'];

let allTexts = new Set();

files.forEach(file => {
   const html = fs.readFileSync(path.join(dir, file), 'utf8');
   const $ = cheerio.load(html);
   
   $('*').contents().each(function() {
      if (this.type === 'text') {
          let t = this.data.trim();
          t = t.replace(/\s+/g, ' '); // Normalize internal spaces
          if (t && t.length > 1 && !t.includes('lucide.createIcons') && !t.includes('{')) {
              allTexts.add(t);
          }
      }
   });

   $('[placeholder]').each(function() {
       let t = $(this).attr('placeholder').trim();
       if (t) allTexts.add(t);
   });
});

const sorted = Array.from(allTexts).sort();
fs.writeFileSync(path.join(dir, 'extracted.json'), JSON.stringify(sorted, null, 2));
console.log(`Extracted ${sorted.length} strings`);
