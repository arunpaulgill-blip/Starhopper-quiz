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
    starhopper_lessons:[],
    starhopper_learning_weeks:[{id:week,family_id:family,student_id:student,week_number:1,starts_on:"2026-12-14",ends_on:"2026-12-19",status:"planned"}],
    starhopper_weekly_plan:[{id:"99999999-9999-4999-8999-999999999999",family_id:family,week_id:week,topic_id:topic,day_of_week:1,activity_type:"lesson",instructions:"Practise adding"}],
    starhopper_question_bank:[
      {id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",family_id:family,topic_id:topic,question_type:"short_answer",prompt:"What is 12 + 5?",options:[],expected_answer:"17",hint:"Count on from 12.",explanation:"12 plus 5 is 17.",difficulty:1,marks:1,active:true},
      {id:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",family_id:family,topic_id:topic,question_type:"multiple_choice",prompt:"Which is 9 + 4?",options:["12","13","14"],expected_answer:"13",hint:"Add four.",explanation:"9 + 4 = 13.",difficulty:1,marks:1,active:true}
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
 await page.locator("#printWorksheet").click();
 if(await page.evaluate(()=>window.__printCalls)!==1)throw new Error("Worksheet print action did not run.");
 await page.locator("#printAnswers").click();
 if(!(await page.locator("#printRoot .paper").getAttribute("class")).includes("answer-key"))throw new Error("Separate answer key was not generated.");
 await page.locator('[data-view="planner"]').click();
 await page.locator("#makeMock").click();
 await page.waitForSelector("#printPreview:not(.hidden)");
 if(errors.length)throw new Error("Browser runtime errors: "+errors.join(" | "));
 console.log("Browser E2E passed: login, family data load, worksheet generation, A4 print action, separate answer key, and weekly mock test.");
}finally{await browser.close();server.close();}

