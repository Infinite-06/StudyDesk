const { _electron: electron } = require('playwright');
const path = require('path');
(async()=>{
 const errors=[];
 const app = await electron.launch({args:['.'],env:{...process.env,STUDYDESK_DATA_DIR:path.resolve('qa/electron-profile')},timeout:60000});
 const page=await app.firstWindow();
 page.on('pageerror',error=>errors.push(error.message));
 await page.waitForTimeout(1500);
 const content=await page.locator('body').innerText();
 console.log(content.slice(0,1000));
 await page.screenshot({path:'qa/electron-desktop.png',fullPage:true});
 console.log('errors',errors);
 console.log('info',await page.evaluate(()=>window.desktop.getInfo()));
 await app.close();
 if(errors.length || !content.includes('练习')) process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
