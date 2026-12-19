import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
const root=process.cwd();
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css"};
const server=createServer(async(req,res)=>{
  try{const path=decodeURIComponent((req.url||"/").split("?")[0]).split("/").filter(Boolean).join("/");const file=path||"index.html";const data=await readFile(join(root,file));res.writeHead(200,{"Content-Type":types[extname(file)]||"application/octet-stream"});res.end(data);}
  catch{res.writeHead(404);res.end("Not found");}
});
await new Promise(resolve=>server.listen(4173,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__printCalls=0;window.print=()=>{window.__printCalls++}});
 const user={id:"11111111-1111-4111-8111-111111111111",email:"owner@example.test"};
 const family="22222222-2222-4222-8222-222222222222",student="33333333-3333-4333-8333-333333333333",subject="44444444-4444-4444-8444-444444444444",chapter="55555555-5555-4555-8555-555555555555",topic="66666666-6666-4666-8666-666666666666",week="77777777-7777-4777-8777-777777777777";
 await page.route("https://nsknbqvkfeetiiiforqw.supabase.co/**",async route=>{
  const url=new URL(route.request().url()),path=url.pathname,method=route.request().method();
  if(path==="/auth/v1/token"){return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({access_token:"test-access",refresh_token:"test-refresh",expires_in:3600,user})})}
  if(path==="/auth/v1/user"){return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(user)})}
  if(path.startsWith("/storage/v1/object/")){return route.fulfill({status:200,contentType:"application/json",body:"{}"})}
  if(path.startsWith("/rest/v1/")){
   const table=path.split("/").pop();
   if(method==="POST"){
    const body=route.request().postDataJSON?.()||{};
    const row={id:"88888888-8888-4888-8888-888888888888",...body};
    return route.fulfill({status:201,contentType:"application/json",body:JSON.stringify([row])});
   }
   if(method==="PATCH"||method==="DELETE")return route.fulfill({status:204,body:""});
   const rows={
    starhopper_family_members:[{family_id:family,role:"owner",user_id:user.id}],
    starhopper_families:[{id:family,name:"Harleen Learning"}],
    starhopper_students:[{id:student,family_id:family,name:"Harleen",grade:"Grade 3",board:"ICSE",active:true}],
    starhopper_subjects:[{id:subject,family_id:family,name:"Mathematics",display_order:0}],
    starhopper_chapters:[{id:chapter,family_id:family,subject_id:subject,title:"Numbers",display_order:0}],
    starhopper_topics:[{id:topic,family_id:family,chapter_id:chapter,title:"Addition",learning_objective:"Add numbers",display_order:0}],
    starhopper_lessons:[{id:"cccccccc-cccc-4ccc-8ccc-cccccccccccc",family_id:family,topic_id:topic,title:"Fire in the Stables",learning_objective:"Retell the story",explanation_en:"Story",explanation_hi:"Kahani",vocabulary:[{word:"Squire",meaning:"A landowner.",hindi:"Ameer aadmi."},{word:"poem",meaning_en:"Writing with rhythm",meaning_hi:"कविता"},"stall"],examples:[{title:"Know the author",text:"Anna Sewell wrote Black Beauty."},{title:"Poem imagery",description:"Memory and imagination."}],oral_questions:[{question:"Who is telling the story?",answer:"Black Beauty, the horse."},"What should we keep in our head?"],independent_practice:"Retell it.",parent_guidance:"Go slowly.",source_pages:[]}],
    starhopper_learning_weeks:[{id:week,family_id:family,student_id:student,week_number:1,starts_on:"2026-12-14",ends_on:"2026-12-19",status:"planned"}],
    starhopper_weekly_plan:[{id:"99999999-9999-4999-8999-999999999999",family_id:family,week_id:week,topic_id:topic,day_of_week:1,activity_type:"lesson",instructions:"Practise adding"}],
    starhopper_question_bank:[
      {id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",family_id:family,topic_id:topic,question_type:"short_answer",prompt:"What is 12 + 5?",options:[],expected_answer:"17",hint:"Count on from 12.",explanation:"12 plus 5 is 17.",difficulty:1,marks:1,active:true},
      {id:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",family_id:family,topic_id:topic,question_type:"mcq",prompt:"Which is 9 + 4?",options:["12","13","14"],expected_answer:"13",hint:"Add four.",explanation:"9 + 4 = 13.",difficulty:1,marks:1,active:true}
    ],
    starhopper_weekly_submissions:[],
    starhopper_topic_performance:[]
   };
   return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(rows[table]||[])});
  }
  return route.fulfill({status:200,contentType:"application/json",body:"{}"});
 });
 await page.goto("http://127.0.0.1:4173/family.html");
 await page.locator("#loginEmail").fill(user.email);
 await page.locator("#loginPassword").fill("test-password");
 await page.locator("#loginForm button[type=submit]").click();
 await page.waitForSelector("#app:not(.hidden)");
 if(!(await page.locator("#sideStudent").textContent()).includes("Harleen"))throw new Error("Family dashboard did not load student profile.");
 await page.locator('[data-view="worksheets"]').click();
 await page.locator("#wsSubject").selectOption(subject);
 await page.locator("#wsTopic").selectOption(topic);
 await page.locator("#worksheetForm button[type=submit]").click();
 await page.waitForSelector("#printPreview:not(.hidden)");
 if(await page.locator("#paperPreview .question").count()!==2)throw new Error("Worksheet did not render all selected questions.");
 if(await page.locator("#paperPreview .options").count()<1)throw new Error("Questions saved as mcq should print their options.");
 await page.locator("#printWorksheet").click();
 if(await page.evaluate(()=>window.__printCalls)!==1)throw new Error("Worksheet print action did not run.");
 await page.locator("#printAnswers").click();
 if(!(await page.locator("#printRoot .paper").getAttribute("class")).includes("answer-key"))throw new Error("Separate answer key was not generated.");
 await page.locator('[data-view="planner"]').click();
 await page.locator("#makeMock").click();
 await page.waitForSelector("#printPreview:not(.hidden)");
 await page.locator('[data-view="curriculum"]').click();
 const topicText=await page.locator("#topicList").innerText();
 if(!topicText.includes("2 practice questions")||!topicText.includes("Not practised yet"))throw new Error("Topic understanding summary is missing: "+topicText);
 if(await page.locator("#chapterForm, #topicForm, #lessonForm").count())throw new Error("Manual curriculum forms should be removed.");
 await page.locator('[data-topic]').first().click();
 const guide=new Promise(resolve=>page.once("dialog",async d=>{const t=d.message();await d.dismiss();resolve(t)}));
 await page.locator('[data-lesson]').first().click();
 const guideText=await guide;
 if(guideText.includes("[object Object]"))throw new Error("Parent lesson guide shows [object Object].");
 for(const want of["Squire — A landowner. (Hindi: Ameer aadmi.)","poem — Writing with rhythm (Hindi: कविता)","• stall","Know the author: Anna Sewell wrote Black Beauty.","Poem imagery: Memory and imagination.","Who is telling the story? → Answer: Black Beauty, the horse.","What should we keep in our head?"])if(!guideText.includes(want))throw new Error("Parent lesson guide is missing: "+want);
 await page.goto("http://127.0.0.1:4173/learning.html");
 await page.locator('[data-start]').first().click();
 await page.waitForSelector("#lessonPanel:not(.hidden)");
 const lessonText=await page.locator("#lessonPanel").innerText();
 if(lessonText.includes("[object Object]"))throw new Error("Student lesson shows [object Object].");
 for(const want of["Squire — A landowner.","Know the author: Anna Sewell wrote Black Beauty.","Who is telling the story?"])if(!lessonText.includes(want))throw new Error("Student lesson is missing: "+want);
 if(lessonText.includes("Black Beauty, the horse."))throw new Error("Student lesson must not show oral question answers.");
 await page.locator("#startTopicPractice").click();
 const seen=[];
 for(let i=0;i<2;i++){
  await page.waitForSelector("#practicePanel .practice-question strong");
  const prompt=await page.locator("#practicePanel .practice-question strong").innerText();
  if(seen.includes(prompt))throw new Error("Practice repeated a question inside one set: "+prompt);
  seen.push(prompt);
  if(prompt.includes("9 + 4")){if(!(await page.locator("[data-answer]").count()))throw new Error("mcq question did not show choice buttons.");await page.locator('[data-answer="13"]').click();}
  else{await page.locator("#topicAnswer").fill("17");await page.locator("#submitTopicAnswer").click();}
  await page.waitForFunction(p=>!document.querySelector("#practicePanel .practice-question strong")||document.querySelector("#practicePanel .practice-question strong").innerText!==p,prompt);
 }
 if(!(await page.locator("#practicePanel").innerText()).includes("Practice set finished"))throw new Error("Practice set did not finish after all questions were used.");
 if(errors.length)throw new Error("Browser runtime errors: "+errors.join(" | "));
 console.log("Browser E2E passed: login, family data load, worksheet generation, A4 print action, separate answer key, weekly mock test, readable lesson words, examples and oral questions, and a non-repeating practice set.");
}finally{await browser.close();server.close();}

