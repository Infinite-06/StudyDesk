const {_electron:electron}=require('playwright');
const path=require('path'),fs=require('fs/promises'),assert=require('assert/strict');
(async()=>{
 await fs.mkdir(path.resolve('qa'),{recursive:true});
 const profile=await fs.mkdtemp(path.resolve('qa/packaged-profile-'));
 const launch=()=>electron.launch({executablePath:path.resolve(process.env.STUDYDESK_EXECUTABLE || 'release/win-unpacked/StudyDesk.exe'),env:{...process.env,STUDYDESK_DATA_DIR:profile},timeout:60000});
 let app=await launch(),page=await app.firstWindow();
 await page.waitForTimeout(1200);
 const loaded=await page.evaluate(()=>window.desktop.load());
 assert(loaded.bank.courses.length>=4);
 const expected=JSON.parse(await fs.readFile('data/marxism.json','utf8'));
 assert.deepEqual(loaded.bank.courses.find(c=>c.name==='马克思主义基本原理'),expected.courses[0],'打包题库与最新源数据不一致');
 if(process.env.STUDYDESK_PERSONAL==='1'){
  assert.equal(Object.keys(loaded.legacy.notes).length,994);
  assert.equal(Object.keys(loaded.legacy.wrong).length,153);
  assert.equal(loaded.legacy.progress.question_ids.length,28);
  await page.locator('.question').first().waitFor();
 }else{
  assert.deepEqual(loaded.legacy.notes,{});
  assert.deepEqual(loaded.legacy.wrong,{});
 }
 const state={bank:loaded.bank,notes:{test:{text:'持久化测试'}},wrong:{},favorites:[],history:[],settings:{key:'do-not-save',model:'test'}};
 await page.evaluate(value=>window.desktop.save(value),state);
 await app.close(); await new Promise(resolve=>setTimeout(resolve,1200));
 app=await launch();page=await app.firstWindow();await page.waitForTimeout(800);
 const restored=await page.evaluate(()=>window.desktop.load());
 assert.equal(restored.state.notes.test.text,'持久化测试');
 assert.equal(restored.state.settings.key,undefined);
 await page.screenshot({path:'qa/packaged-desktop.png',fullPage:true});
 await app.close(); await new Promise(resolve=>setTimeout(resolve,1200));
 console.log('Packaged desktop passed: latest Marxism snapshot, 4 courses, '+(process.env.STUDYDESK_PERSONAL==='1'?'994 notes / 153 wrongs / resumed 28 questions':'clean seed')+', state restored after restart, key absent.');
})().catch(error=>{console.error(error);process.exitCode=1});
