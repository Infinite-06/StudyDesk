const {_electron:electron}=require('playwright');
const path=require('path'),fs=require('fs/promises'),assert=require('assert/strict');
const {retireMilitaryChapters,retiredMilitaryChapters}=require('../dist-electron/retire-military');
let running;
(async()=>{
 await fs.mkdir(path.resolve('qa'),{recursive:true});
 const profile=await fs.mkdtemp(path.resolve('qa/packaged-profile-'));
 let previous;
 if(process.env.STUDYDESK_MIGRATION_SOURCE){
  const snapshot=await fs.readFile(process.env.STUDYDESK_MIGRATION_SOURCE,'utf8');
  previous=JSON.parse(snapshot);
  await fs.writeFile(path.join(profile,'study-state.json'),snapshot);
 }
 const launch=async()=>running=await electron.launch({executablePath:path.resolve(process.env.STUDYDESK_EXECUTABLE || 'release/win-unpacked/StudyDesk.exe'),env:{...process.env,STUDYDESK_DATA_DIR:profile},timeout:60000});
 let app=await launch(),page=await app.firstWindow();
 await page.waitForTimeout(1200);
 const loaded=await page.evaluate(()=>window.desktop.load());
 if(previous){
  for(const field of ['notes','wrong','favorites','history','progress']) assert.deepEqual(loaded.state[field],retireMilitaryChapters(previous)[field],field+'升级时变化');
  console.log('Existing learning snapshot preserved during five-course migration.');
 }
 assert(loaded.bank.courses.length>=5);
 const military=loaded.bank.courses.find(c=>c.name==='军事理论');
 assert(!military.chapters.some(ch=>retiredMilitaryChapters.includes(ch.name)),'被删章节重新出现');
 const xigai=JSON.parse(await fs.readFile("data/xigai.json","utf8"));
 assert.deepEqual(loaded.bank.courses.find(c=>c.name===xigai.courses[0].name),xigai.courses[0],"习概打包快照不一致");
 const expected=JSON.parse(await fs.readFile('data/marxism.json','utf8'));
 assert.deepEqual(loaded.bank.courses.find(c=>c.name==='马克思主义基本原理'),expected.courses[0],'打包题库与最新源数据不一致');
 if(process.env.STUDYDESK_PERSONAL==='1'){
  assert.equal(Object.keys(loaded.legacy.notes).length,994);
  assert.equal(Object.keys(loaded.legacy.wrong).length,153);
  const legacyProgress=retireMilitaryChapters({progress:JSON.parse(await fs.readFile('seed/test_progress.json','utf8'))}).progress;
  assert.deepEqual(loaded.legacy.progress,legacyProgress);
  if((previous?retireMilitaryChapters(previous).progress:loaded.legacy.progress)?.question_ids?.length) await page.locator('.question').first().waitFor();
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
 console.log('Packaged desktop passed: latest Marxism snapshot, 5 courses, '+(process.env.STUDYDESK_PERSONAL==='1'?'994 notes / 153 wrongs / migrated progress':'clean seed')+', state restored after restart, key absent.');
})().catch(async error=>{if(running)await running.close().catch(()=>{});console.error(error);process.exitCode=1});
