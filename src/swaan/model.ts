import definitions from './screens.json';
import inventory from './inventory.json';

export type Form = Record<string,string>;
export function couponTarget(code:string) {
  return code.trim().toUpperCase()==='SWAAN10' ? 'coupon-applied' : 'coupon-invalid';
}
export type Spec = {
  title: string;
  description: string;
  fields: string[];
  actions: string[][];
  errorFor?: string;
};
const source: Record<string, Spec | { base: string }> = definitions;
export const screens: Record<string, Spec & {base: string; name: string}> = {};
export const ids = Object.keys(source);
ids.forEach((id,index) => {
  const entry = source[id];
  const base = 'base' in entry ? entry.base : id;
  screens[id] = { ...source[base] as Spec, base, name: inventory[index] };
});

export function destination(target:string, desktop:boolean) {
  const alternate = 'desktop-' + target.replace('mobile-directory','directory');
  return desktop && screens[alternate] ? alternate : target;
}

export function validate(fields:string[], draft:Form) {
  for (const field of fields) {
    const value = draft[field]?.trim();
    if (!value) return 'Enter ' + field.toLowerCase() + '.';
    if (/email/i.test(field) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return 'Enter a valid email address.';
    if (field === 'Password' && value.length < 6) return 'Use at least six characters for the password.';
    if (field === 'Confirm password' && value !== draft.Password) return 'Passwords must match.';
    if (field.startsWith('Rating') && !/^[1-5]$/.test(value)) return 'Choose a rating from 1 to 5.';
    if (field === 'Amount' && !(Number(value)>0 && Number.isFinite(Number(value)))) return 'Enter a positive amount.';
  }
  return '';
}
export function safeFields(draft:Form) {
  return Object.fromEntries(Object.entries(draft).filter(([field])=>! /password|email|phone|mfa|registration|proof|representative|payment method/i.test(field)));
}

export const cities = ['Hyderabad', 'Bilaspur', 'Bengaluru'];
export const jobs = [
  {role:'Business Analyst', company:'Meesho', city:'Bengaluru', pay:'₹35,000–50,000 / mo', tag:'Analytics', logo:require('../../assets/swaan/17c716374f033218.svg')},
  {role:'Junior UI/UX Designer', company:'Myntra', city:'Remote', pay:'₹30,000–45,000 / mo', tag:'Design', logo:require('../../assets/swaan/b79f1a6ea59e209d.svg')},
  {role:'Operations Executive', company:'Flipkart', city:'Bilaspur', pay:'₹25,000–32,000 / mo', tag:'Operations', logo:require('../../assets/swaan/7550f7d4bfd2318d.svg')},
  {role:'Software Engineer', company:'Google', city:'Remote', pay:'₹65,000–90,000 / mo', tag:'Engineering', logo:require('../../assets/swaan/cfb346598de9e7fa.svg')},
  ...['Cafe team member','Store assistant','Customer support','Driver','Delivery associate','Electrician','Plumber','Retail associate','Construction supervisor','Factory operator','Security guard','Cook','Teaching assistant'].map((role,i)=>({
    role, company:i===0?'Beanhouse':'Local hiring team', city:i===2?'Remote':'Bilaspur', pay:i===0?'₹450–650 / shift':'₹18,000–28,000 / mo', tag:'Local', logo:0
  })),
  {role:'Delivery associate',company:'Local hiring team',city:'Hyderabad',pay:'₹22,000–28,000 / mo',tag:'Local',logo:0},
  {role:'Customer support',company:'Local hiring team',city:'Hyderabad',pay:'₹25,000–32,000 / mo',tag:'Local',logo:0},
];

export const demoCandidates=[
 {owner:'sample-designer',certificates:"Interaction design · Meadow Design · 2023",achievements:"Led usability testing for a mobile booking platform.",name:'Aditi Rao · Sample',title:'Product designer',city:'Hyderabad',detail:'Fictional candidate designing accessible mobile experiences for small businesses.',availability:'Available in 2 weeks',projects:'Sample mobile booking flow and design system.',schedule:'Full-time',experience:"2024 - Present | Product designer | Studio Kite\n2023 - 2024 | UI designer | Meadow Design",skills:'Figma, User research, Prototyping',premium:0},
 {owner:'sample-developer',certificates:"React foundations · Studio Kite · 2024",achievements:"Built a reusable library of 24 accessible components.",name:'Rohan Sen · Sample',title:'Frontend developer',city:'Bilaspur',detail:'Fictional candidate building responsive applications and reusable UI components.',availability:'Available immediately',projects:'Sample job search dashboard and portfolio site.',schedule:'Full-time',experience:"2025 - Present | Frontend developer | Northstar Labs\n2024 - 2025 | Web developer | Studio Kite",skills:'React, JavaScript, Git',premium:0},
];
