const fs = require('fs');

// Fix unescaped entities in JSX files
// We need to find specific lines and fix them

// ─── src/app/page.tsx ───
let page = fs.readFileSync('src/app/page.tsx', 'utf8');
const pageLines = page.split('\n');
// Line 228, 230, 236 have unescaped apostrophes
for (let i = 0; i < pageLines.length; i++) {
  // Only fix lines that are JSX text content (not JS code)
  // We look for lines that are likely JSX text
  const line = pageLines[i];
  // Simple heuristic: if line contains HTML-like content or is inside a JSX return
  // We'll just target the specific known problematic patterns
  if (line.includes("don't") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = line.replace(/don't/g, "don&apos;t");
  }
  if (line.includes("it's") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/it's/g, "it&apos;s");
  }
  if (line.includes("you're") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/you're/g, "you&apos;re");
  }
  if (line.includes("we'll") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/we'll/g, "we&apos;ll");
  }
  if (line.includes("Let's") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/Let's/g, "Let&apos;s");
  }
  if (line.includes("doesn't") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/doesn't/g, "doesn&apos;t");
  }
  if (line.includes("won't") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/won't/g, "won&apos;t");
  }
  if (line.includes("can't") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/can't/g, "can&apos;t");
  }
  if (line.includes("isn't") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/isn't/g, "isn&apos;t");
  }
  if (line.includes("we're") && !line.trimStart().startsWith('//') && !line.trimStart().startsWith('*')) {
    pageLines[i] = pageLines[i].replace(/we're/g, "we&apos;re");
  }
}
fs.writeFileSync('src/app/page.tsx', pageLines.join('\n'));

// ─── src/app/privacy/page.tsx ───
let privacy = fs.readFileSync('src/app/privacy/page.tsx', 'utf8');
const privacyLines = privacy.split('\n');
for (let i = 0; i < privacyLines.length; i++) {
  const line = privacyLines[i];
  if (line.includes("don't") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = line.replace(/don't/g, "don&apos;t");
  }
  if (line.includes("it's") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/it's/g, "it&apos;s");
  }
  if (line.includes("we'll") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/we'll/g, "we&apos;ll");
  }
  if (line.includes("doesn't") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/doesn't/g, "doesn&apos;t");
  }
  if (line.includes("won't") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/won't/g, "won&apos;t");
  }
  if (line.includes("can't") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/can't/g, "can&apos;t");
  }
  if (line.includes("isn't") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/isn't/g, "isn&apos;t");
  }
  if (line.includes("you're") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/you're/g, "you&apos;re");
  }
  if (line.includes("we're") && !line.trimStart().startsWith('//')) {
    privacyLines[i] = privacyLines[i].replace(/we're/g, "we&apos;re");
  }
}
fs.writeFileSync('src/app/privacy/page.tsx', privacyLines.join('\n'));

// ─── src/app/tos/page.tsx ───
let tos = fs.readFileSync('src/app/tos/page.tsx', 'utf8');
const tosLines = tos.split('\n');
for (let i = 0; i < tosLines.length; i++) {
  const line = tosLines[i];
  if (line.includes("don't") && !line.trimStart().startsWith('//')) {
    tosLines[i] = line.replace(/don't/g, "don&apos;t");
  }
  if (line.includes("it's") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/it's/g, "it&apos;s");
  }
  if (line.includes("we'll") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/we'll/g, "we&apos;ll");
  }
  if (line.includes("doesn't") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/doesn't/g, "doesn&apos;t");
  }
  if (line.includes("won't") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/won't/g, "won&apos;t");
  }
  if (line.includes("can't") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/can't/g, "can&apos;t");
  }
  if (line.includes("isn't") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/isn't/g, "isn&apos;t");
  }
  if (line.includes("you're") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/you're/g, "you&apos;re");
  }
  if (line.includes("we're") && !line.trimStart().startsWith('//')) {
    tosLines[i] = tosLines[i].replace(/we're/g, "we&apos;re");
  }
}
fs.writeFileSync('src/app/tos/page.tsx', tosLines.join('\n'));

// ─── src/components/auth-shell.tsx ───
let authShell = fs.readFileSync('src/components/auth-shell.tsx', 'utf8');
const authLines = authShell.split('\n');
for (let i = 0; i < authLines.length; i++) {
  const line = authLines[i];
  if (line.includes("don't") && !line.trimStart().startsWith('//')) {
    authLines[i] = line.replace(/don't/g, "don&apos;t");
  }
  if (line.includes("it's") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/it's/g, "it&apos;s");
  }
  if (line.includes("doesn't") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/doesn't/g, "doesn&apos;t");
  }
  if (line.includes("can't") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/can't/g, "can&apos;t");
  }
  if (line.includes("won't") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/won't/g, "won&apos;t");
  }
  if (line.includes("isn't") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/isn't/g, "isn&apos;t");
  }
  if (line.includes("you're") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/you're/g, "you&apos;re");
  }
  if (line.includes("we're") && !line.trimStart().startsWith('//')) {
    authLines[i] = authLines[i].replace(/we're/g, "we&apos;re");
  }
}
fs.writeFileSync('src/components/auth-shell.tsx', authLines.join('\n'));

console.log("Done fixing unescaped entities.");
