import {createServer} from 'vite'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/.pnpm/playwright-core@1.60.0/node_modules/playwright-core')
const server=await createServer({define:{'import.meta.env.VITE_ADMIN_EMAILS':'"  QA-ADMIN@invalid.test, , Second@example.com "'},plugins:[{
name:'synthetic-auth-fixture',enforce:'pre',
resolveId(id){if(id==='firebase/auth')return '\0mock-firebase-auth'},
load(id){if(id==='\0mock-firebase-auth')return `
export class FixtureUser{
uid='test';email='student@example.test';displayName='Tester';providerData=[];
emailVerified=!sessionStorage.getItem('unverified')
async getIdToken(){return 'fixture-token'}
async reload(){if(window.refreshFailure)throw Error('failed refresh');this.emailVerified=!!window.testVerified}
}
export const initializeAuth=()=>({currentUser:new FixtureUser(),async authStateReady(){}})
export function onAuthStateChanged(auth,cb){let ready=true;queueMicrotask(()=>{if(ready)cb(auth.currentUser)});return ()=>{ready=false}}
export const browserLocalPersistence={},browserSessionPersistence={},browserPopupRedirectResolver={},GoogleAuthProvider=class {}
export function createUserWithEmailAndPassword(){}
export function signInWithEmailAndPassword(){}
export function signInWithPopup(){}
export function signOut(){}
export function sendEmailVerification(user){if(!(user instanceof FixtureUser))throw Error('missing SDK instance')}
`}
}],server:{host:'127.0.0.1',port:5195,strictPort:true,hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
const page=await browser.newPage({viewport:{width:320,height:568}})
//await page.route('**/*', route=>route.request().url().startsWith('http://127.0.0.1:5195/')?route.continue():route.abort())
page.on('pageerror',e=>console.error(e.message))
page.setDefaultTimeout(5000)
const openLanding=async()=>{await page.goto('http://127.0.0.1:5195/');await page.locator('#start[hidden]').waitFor({state:'attached'});await page.evaluate(()=>document.fonts.ready)}
async function measure(){return page.locator('#landing').evaluate(el=>{let root=el.getRootNode();let out={};for(let q of ['.tag','h1','#landing p','#landing .actions','#landing .stats','#landing .stats div:last-child small','footer','#hint']){let elem=root.querySelector(q);let {x,y,width,height,bottom}=elem.getBoundingClientRect();out[q]=[x,y,width,height,bottom].map(v=>Math.round(v))};return out})}

const problems=[]
const requests=[]
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
await page.route('**/*',async route=>{
const req=route.request()
const {hostname,pathname}=new URL(req.url())
if(hostname==='127.0.0.1' && req.resourceType()!=='xhr')return route.continue()
if(req.resourceType()!=='xhr'&&req.resourceType()!=='fetch')return route.abort()
if(req.headers().authorization!=='Bearer fixture-token')problems.push('missing auth '+pathname)
requests.push(pathname)
const bodies={'/api/v1/knowledge-hub/me/progress':[],'/api/v1/knowledge-hub/subjects':[],'/feed':{posts:[],following:[],poll:[0,0,0,0],vote:null},'/notifications':{notifications:[],unread_count:0},'/messages/unread':{unread:0},'/documents':{documents:[]},'/usage/activity':{status:'ok'},'/motivation':{daily_quote:'Quote'},'/revision':{'7_day':[], '30_day':[],last_minute:[],personalized_focus:[]},'/pyq/analytics':{total_attempts:0}}
if(!bodies[pathname])problems.push('unknown '+pathname)
return route.fulfill({json:bodies[pathname]??{},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}})
})
try{
const host='http://127.0.0.1:5195/'
await page.setViewportSize({width:1366,height:768})
await page.goto(host+'login')
await page.getByRole('button',{name:'Sign Up',exact:true}).waitFor()
console.log(await page.evaluate(async()=>{
const admin=await import('/src/utils/admin.ts')
const context=await import('/src/context/AuthContext.tsx')
return [context.ADMIN_EMAILS===admin.ADMIN_EMAILS,context.isUserAdmin===admin.isUserAdmin,context.isUserAdmin('  Qa-ADMIN@INVALID.test  '),context.isUserAdmin('  '),context.isAccountVerified({email:'second@example.COM'}),context.isAccountVerified({email:'student@example.test'})]
}))
await page.evaluate(()=>sessionStorage.setItem('unverified','1'))
await page.goto(host+'feed')
await page.getByText('Email Verification Required').waitFor()
await page.getByText('I have verified, let me in').click()
await page.getByText(/Email is not verified yet/).waitFor()
await page.getByText('Resend Verification Email').click()
await page.getByText(/Verification email sent to/).waitFor()
await page.evaluate(()=>window.testVerified=true)
await page.getByText('I have verified, let me in').click()
await page.locator('header').first().waitFor()
console.log(await page.evaluate(async()=>{
const {auth}=await import('/src/config/firebase.ts')
return [auth.currentUser.emailVerified,typeof auth.currentUser.getIdToken]
}))
await page.evaluate(()=>sessionStorage.removeItem('unverified'))
for (let [path,expected] of [['feed','/feed'],['chat','/documents'],['motivation','/motivation'],['revision','/revision'],['progress','/pyq/analytics']]){
requests.length=0
await page.goto(host+path)
await page.locator('header').first().waitFor()
await page.waitForLoadState('networkidle')
console.log(path,requests)
assert.ok(requests.includes(expected))
}
assert.deepEqual(problems,[])
}finally{console.log('Errors',problems.slice(0,8));await browser.close();await server.close()}
