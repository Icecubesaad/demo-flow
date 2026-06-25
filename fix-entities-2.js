const fs = require('fs');

// Files that need JSX entity escaping based on grep search
const files = [
  'src/app/(auth)/reset/page.tsx',
  'src/app/dashboard/jobs/[id]/page.tsx',
  'src/app/dashboard/new/page.tsx',
  'src/app/dashboard/page.tsx',
  'src/app/pricing/page.tsx',
];

// Contractions / possessives to escape (only in JSX text, not in JS string delimiters)
const replacements = [
  [/we'll/g, "we&apos;ll"],
  [/We'll/g, "We&apos;ll"],
  [/it's/g, "it&apos;s"],
  [/It's/g, "It&apos;s"],
  [/don't/g, "don&apos;t"],
  [/Don't/g, "Don&apos;t"],
  [/doesn't/g, "doesn&apos;t"],
  [/Doesn't/g, "Doesn&apos;t"],
  [/can't/g, "can&apos;t"],
  [/Can't/g, "Can&apos;t"],
  [/won't/g, "won&apos;t"],
  [/Won't/g, "Won&apos;t"],
  [/isn't/g, "isn&apos;t"],
  [/Isn't/g, "Isn&apos;t"],
  [/you've/g, "you&apos;ve"],
  [/You've/g, "You&apos;ve"],
  [/you'd/g, "you&apos;d"],
  [/You'd/g, "You&apos;d"],
  [/you're/g, "you&apos;re"],
  [/You're/g, "You&apos;re"],
  [/we're/g, "we&apos;re"],
  [/We're/g, "We&apos;re"],
  [/they're/g, "they&apos;re"],
  [/They're/g, "They&apos;re"],
  [/there's/g, "there&apos;s"],
  [/There's/g, "There&apos;s"],
  [/what's/g, "what&apos;s"],
  [/What's/g, "What&apos;s"],
  [/that's/g, "that&apos;s"],
  [/That's/g, "That&apos;s"],
  [/let's/g, "let&apos;s"],
  [/Let's/g, "Let&apos;s"],
  [/I'm/g, "I&apos;m"],
  [/I've/g, "I&apos;ve"],
  [/I'll/g, "I&apos;ll"],
  [/I'd/g, "I&apos;d"],
];

for (const filePath of files) {
  if (!fs.existsSync(filePath)) {
    console.log(`Skipping (not found): ${filePath}`);
    continue;
  }
  
  let content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  let changed = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trimStart();
    
    // Skip JS-only lines (imports, comments, pure code)
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('import ')) continue;
    
    let newLine = line;
    for (const [pattern, replacement] of replacements) {
      newLine = newLine.replace(pattern, replacement);
    }
    
    if (newLine !== line) {
      lines[i] = newLine;
      changed = true;
    }
  }
  
  if (changed) {
    fs.writeFileSync(filePath, lines.join('\n'));
    console.log(`Fixed: ${filePath}`);
  } else {
    console.log(`No changes: ${filePath}`);
  }
}

console.log('Done.');
