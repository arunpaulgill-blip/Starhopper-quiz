import { availableStudyWeeks, studyWeekRange, dateForStudyDay } from "./learningRules.mjs";

(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const state = {session:null,user:null,family:null,role:null,student:null,subjects:[],chapters:[],topics:[],lessons:[],weeks:[],plan:[],questions:[],submissions:[],reviews:[],approvals:[],members:[],performance:[],sessions:[],history:[],materials:[],scheduleSettings:null,activeTopic:null,worksheet:null};
  const API="https://nsknbqvkfeetiiiforqw.supabase.co";
  const KEY="sb_publishable_Wy1eosnJpVzCI91ptpu0fA_CoRsYoWC";
  const SUPPORTIVE_GUIDE_HI="पहले पाठ को छोटे हिस्सों में समझाएँ, मुख्य शब्दों और विचारों पर ध्यान दें, फिर बच्चे से अपने शब्दों में बताने को कहें। लिखित उत्तर से पहले उसे बोलकर सोचने दें और ज़रूरत पर छोटा संकेत दें। सोचने का समय दें; तुरंत सही या परिपूर्ण उत्तर पर ज़ोर न दें। चिल्लाएँ, डाँटें, तुलना या धमकी न दें। कठिन लगे तो हिस्सों में बाँटें; बच्चा परेशान हो तो विराम लें और अगले दिन जारी करें। लक्ष्य समझ, भरोसा और स्वतंत्र रूप से अपने शब्द कहना है।";
  const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const formatLessonText = value => {
    if (value == null) return "";
    if (Array.isArray(value)) {
      const items = value.map(formatLessonText).filter(Boolean);
      const hasStructuredEntry = value.some(item => item !== null && typeof item === "object");
      return items.join(hasStructuredEntry ? "\n\n" : "\n");
    }
    if (typeof value === "object") {
      return Object.entries(value)
        .filter(([, entry]) => entry != null && entry !== "")
        .map(([key, entry]) => {
          const label = key
            .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
            .replace(/[_-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .replace(/\b(en|eng)\b/gi, "English")
            .replace(/\b(hi|hin)\b/gi, "Hindi")
            .replace(/\b\w/g, character => character.toUpperCase()) || "Detail";
          const text = formatLessonText(entry);
          if (!text) return "";
          return entry !== null && typeof entry === "object"
            ? label + ":\n" + text.split("\n").map(line => "  " + line).join("\n")
            : label + ": " + text;
        })
        .filter(Boolean)
        .join("\n");
    }
    return String(value);
  };
  const today = () => {const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
  const monday = d => {const x=new Date(d);const day=(x.getDay()+6)%7;x.setDate(x.getDate()-day);return x.toISOString().slice(0,10)};
  const plusDays = (s,n) => {const d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
  const pretty = s => new Date(s+"T12:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short"});
  const toast = (m,err=false) => {const t=$("toast");t.textContent=m;t.style.background=err?"#fff0e7":"#e6f1e9";t.style.color=err?"#99532c":"#245a47";t.classList.add("show");setTimeout(()=>t.classList.remove("show"),4500)};
  async function session(){const s=await window.SupaSync.getCurrentSession();if(!s)throw new Error("Your session has expired. Please sign in again.");state.session=s;state.user=s.user;return s}
  async function api(path,{method="GET",body,prefer,raw=false}={}){const s=await session();const h={apikey:KEY,Authorization:"Bearer "+s.access_token};if(!raw)h["Content-Type"]="application/json";if(prefer)h.Prefer=prefer;const r=await fetch(API+"/rest/v1/"+path,{method,headers:h,body:body===undefined?undefined:(raw?body:JSON.stringify(body))});const txt=await r.text();let data;try{data=txt?JSON.parse(txt):null}catch{data=txt}if(!r.ok)throw new Error(data?.message||data?.hint||data?.error_description||"Request failed ("+r.status+")");return data}
  async function rpc(name,args){return api("rpc/"+name,{method:"POST",body:args})}
  const insert=(table,row)=>api(table,{method:"POST",body:row,prefer:"return=representation"});
  const update=(table,filter,row)=>api(table+"?"+filter,{method:"PATCH",body:row,prefer:"return=representation"});
  const select=(table,query)=>api(table+"?"+query);
  function showView(view){document.querySelectorAll(".view").forEach(x=>x.classList.remove("active"));$("view-"+view)?.classList.add("active");document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.view===view));const titles={overview:"Good morning!",curriculum:"Lessons & curriculum",planner:"Flexible study timetable",worksheets:"Worksheets & assessment papers",submissions:"Workbook uploads",review:"Parent review",progress:"Learning progress",settings:"Family settings"};$("viewTitle").textContent=titles[view]||"StarHopper";if(view==="review")loadReview().catch(e=>toast(e.message,true));}
  function wireNav(){document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.go)));$("signOut").addEventListener("click",async()=>{await window.SupaSync.signOut();location.reload()});}
  async function boot(){ $("todayLabel").textContent=new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"short"}); wireNav();const s=await window.SupaSync.getCurrentSession();if(!s){$("authGate").classList.remove("hidden");$("loginForm").addEventListener("submit",login);return}state.session=s;state.user=s.user;await loadFamily();if(state.family){$("app").classList.remove("hidden");}else{$("app").classList.add("hidden");return;}}
  async function login(e){e.preventDefault();$("authMessage").textContent="Signing in…";try{await window.SupaSync.signIn($("loginEmail").value.trim(),$("loginPassword").value);location.reload()}catch(err){$("authMessage").textContent=err.message}}
  async function loadFamily(){
    const memberships=await select("starhopper_family_members","select=family_id,role&user_id=eq."+encodeURIComponent(state.user.id)+"&limit=1");
    if(!memberships.length){$("authGate").classList.remove("hidden");$("app").classList.add("hidden");$("authMessage").textContent="This account is not yet linked to a family. Sign in with the family owner account, or ask the owner to invite this verified email.";const box=document.querySelector(".auth-card");if(!box.querySelector("#createFamilyBtn")){const b=document.createElement("button");b.id="createFamilyBtn";b.className="primary";b.textContent="Create Harleen's family space";b.style.marginTop="12px";b.onclick=createFamily;box.appendChild(b)}return}
    state.family=memberships[0].family_id;state.role=memberships[0].role;
    const [fam,students,subjects,weeks,lessons,topics,chapters,plan,questions,subs,members,performance,sessions,history,materials,reviews,approvals,settings]=await Promise.all([
      select("starhopper_families","select=*&id=eq."+state.family+"&limit=1"),
      select("starhopper_students","select=*&family_id=eq."+state.family+"&active=eq.true&limit=1"),
      select("starhopper_subjects","select=*&family_id=eq."+state.family+"&order=display_order"),
      select("starhopper_learning_weeks","select=*&family_id=eq."+state.family+"&order=week_number.desc"),
      select("starhopper_lessons","select=*&family_id=eq."+state.family+"&order=created_at.desc"),
      select("starhopper_topics","select=*&family_id=eq."+state.family+"&order=display_order"),
      select("starhopper_chapters","select=*&family_id=eq."+state.family+"&order=display_order"),
      select("starhopper_weekly_plan","select=*&family_id=eq."+state.family+"&order=scheduled_on,display_order"),
      select("starhopper_question_bank","select=*&family_id=eq."+state.family+"&active=eq.true&order=created_at.desc"),
      select("starhopper_weekly_submissions","select=*&family_id=eq."+state.family+"&order=submitted_at.desc"),
      select("starhopper_family_members","select=family_id,user_id,role,created_at&family_id=eq."+state.family),
      select("starhopper_topic_performance","select=*&family_id=eq."+state.family),
      select("starhopper_learning_sessions","select=*&family_id=eq."+state.family+"&order=created_at.desc"),
      select("starhopper_activity_history","select=*&family_id=eq."+state.family+"&order=created_at.desc&limit=100"),
      select("starhopper_weekly_materials","select=*&family_id=eq."+state.family+"&order=created_at.desc"),
      select("starhopper_weekly_reviews","select=*&family_id=eq."+state.family+"&order=reviewed_at.desc"),
      select("starhopper_weekly_approvals","select=*&family_id=eq."+state.family),
      select("starhopper_learning_settings","select=*&family_id=eq."+state.family+"&limit=1")
    ]);
    state.familyRow=fam[0];state.student=students[0]||null;state.subjects=subjects;state.weeks=weeks;state.lessons=lessons;state.topics=topics;state.chapters=chapters;state.plan=plan;state.questions=questions;state.submissions=subs;state.members=members;state.performance=performance;state.sessions=sessions;state.history=history;state.materials=materials;state.reviews=reviews;state.approvals=approvals;state.scheduleSettings=settings[0]||null;
    if(!state.student){await insert("starhopper_students",{family_id:state.family,name:"Harleen",grade:"Grade 3",board:"ICSE"});return loadFamily()}
    if(!state.subjects.length){for(const [i,name] of ["Mathematics","English","Hindi","Science","EVS / Social Studies","Computer"].entries())await insert("starhopper_subjects",{family_id:state.family,name,display_order:i});return loadFamily()}
    renderAll();
  }
  async function createFamily(){try{const id=await rpc("starhopper_create_family",{p_name:"Harleen Learning"});state.family=typeof id==="string"?id:id?.[0];toast("Family space created.");location.reload()}catch(e){$("authMessage").textContent=e.message}}
  function renderAll(){
    $("sideStudent").textContent=state.student.name;
    $("welcomeText").textContent=state.student.name+"'s Grade 3 ICSE learning space. Keep the routine gentle, consistent and focused on understanding.";
    $("statRole").textContent=state.role==="owner"?"Owner":state.role;
    $("statEmail").textContent=state.user.email;$("footerEmail").textContent=state.user.email;
    $("familyInfo").textContent=(state.familyRow?.name||"Harleen Learning")+" · "+state.role+" · "+state.user.email;
    $("studentName").value=state.student.name;
    const current=state.weeks[0];
    $("statWeek").textContent=current?"Week "+current.week_number:"—";
    $("statStatus").textContent=current?current.status.replaceAll("_"," "):"Create your first week";
    $("statLessons").textContent=state.sessions.filter(s=>s.completed).length;
    $("statRevision").textContent=state.performance.filter(p=>p.needs_revision).length;
    const setting=state.scheduleSettings;
    const weeks=setting?availableStudyWeeks(setting.official_start_date,setting.exam_period_end):0;
    const created=Math.max(0,...state.weeks.map(w=>w.week_number));
    $("officialStartDate").value=setting?.official_start_date||"";
    $("examPeriodEnd").value=setting?.exam_period_end||"2027-03-31";
    $("pausePlan").checked=Boolean(setting?.plan_paused);
    $("scheduleSummary").textContent=setting?(setting.plan_paused?"The learning plan is paused. Resume it here when ready.":weeks+" study weeks fit between the official start and last exam-period date."):"Choose the official school start date and last exam-period date to calculate the study weeks.";
    $("officialStartDate").disabled=state.role!=="owner"||Boolean(state.weeks.length);
    $("examPeriodEnd").disabled=state.role!=="owner";
    $("pausePlan").disabled=state.role!=="owner";
    $("scheduleForm").querySelector('button[type="submit"]').disabled=state.role!=="owner";
    let setupMessage="Set the learning calendar before creating a week.";
    if(setting?.plan_paused) setupMessage="The learning plan is paused. Resume it when ready.";
    else if(setting&&!weeks) setupMessage="Choose an exam-period date on or after the official start date.";
    else if(setting&&!state.topics.length&&created<weeks) setupMessage="Your dates are saved. Open Lessons & curriculum, add a textbook chapter and topic, then create Week "+(created+1)+" here.";
    else if(setting&&created<weeks) setupMessage="Week "+(created+1)+" of "+weeks+" is ready to create. The next week stays locked until owner approval.";
    else if(setting) setupMessage="All "+weeks+" study weeks are scheduled.";
    $("scheduleProgress").textContent=setupMessage;
    fillSelect("subjectSelect",state.subjects,"id","name");
    fillSelect("wsSubject",state.subjects,"id","name");
    fillSelect("planWeek",state.weeks,"id",w=>"Week "+w.week_number+" · "+w.status);
    fillSelect("uploadWeek",state.weeks,"id",w=>"Week "+w.week_number+" · "+w.status);
    fillSelect("questionPaperWeek",state.weeks,"id",w=>"Week "+w.week_number);
    fillSelect("answerSheetWeek",state.weeks,"id",w=>"Week "+w.week_number);fillSelect("worksheetUploadWeek",state.weeks,"id",w=>"Week "+w.week_number);
    fillTopics();renderTopics();renderLessons();renderWeeks();renderPlanItems();renderSubmissions();renderMembers();renderProgress();renderAssessments();
    $("reviewNotice").textContent=state.role==="owner"?"You are the family owner. Only your account can approve a week.":"You can upload workbook pages and view feedback. Final weekly approval is reserved for the family owner.";
    $("createWeek").classList.toggle("hidden",state.role!=="owner");
    const previous=state.weeks.find(w=>w.week_number===created);
    $("createWeek").disabled=state.role!=="owner"||Boolean(setting?.plan_paused)||!setting||(created>0&&previous?.status!=="approved")||created>=weeks||!state.topics.length;
    $("createWeek").textContent=created>=weeks&&weeks?"All "+weeks+" study weeks scheduled":!setting?"Save calendar first":!state.topics.length?"Add a textbook topic first":"Create week "+(created+1);
  }
  function fillSelect(id,items,key,label){const el=$(id);if(!el)return;const old=el.value;el.innerHTML=items.map(x=>'<option value="'+esc(x[key])+'">'+esc(typeof label==="function"?label(x):x[label])+'</option>').join("");if(items.some(x=>String(x[key])===old))el.value=old}
  function fillTopics(){const s=$("subjectSelect")?.value;const chapters=state.chapters.filter(c=>c.subject_id===s);fillSelect("chapterSelect",chapters,"id","title");const topics=state.topics.filter(t=>chapters.some(c=>c.id===t.chapter_id));fillSelect("planTopic",topics,"id","title");fillSelect("wsTopic",topics,"id","title");const pre=$("topicPrerequisite");if(pre){const old=pre.value;pre.innerHTML='<option value="">No prerequisite</option>'+state.topics.filter(t=>t.id!==state.activeTopic).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.title)+'</option>').join("");if([...pre.options].some(o=>o.value===old))pre.value=old}}
  function renderTopics(){const chapter=$("chapterSelect")?.value;const topics=state.topics.filter(t=>t.chapter_id===chapter);$("topicList").innerHTML=topics.length?topics.map(t=>'<div class="list-item"><div><b>'+esc(t.title)+'</b><small>'+esc(t.learning_objective||"Learning concept")+'</small></div><button class="text-button" data-topic="'+t.id+'">Open</button></div>').join(""):'<p class="empty-state">Add a chapter and topic to begin.</p>';document.querySelectorAll("[data-topic]").forEach(b=>b.onclick=()=>{state.activeTopic=b.dataset.topic;renderLessons();$("lessonTitle").focus()});}
  function renderLessons(){
    const list=state.lessons.filter(l=>!state.activeTopic||l.topic_id===state.activeTopic);
    $("lessonList").innerHTML=list.length?list.map(l=>{
      const sources=Array.isArray(l.source_pages)?l.source_pages:[];
      return '<div class="list-item"><div><b>'+esc(l.title)+'</b><small>'+esc(l.learning_objective||l.explanation_en||"Lesson saved")+'</small></div><div><button class="text-button" data-lesson="'+l.id+'">View guide</button>'+sources.map((p,i)=>'<button class="text-button" data-source="'+l.id+'" data-source-index="'+i+'">Textbook page '+(i+1)+'</button>').join("")+'</div></div>'
    }).join(""):'<p class="empty-state">No lessons saved yet. Select a topic and add the textbook explanation.</p>';
    document.querySelectorAll("[data-lesson]").forEach(b=>b.onclick=()=>{
      const l=state.lessons.find(x=>x.id===b.dataset.lesson);
      alert(l.title+"\n\nLEARNING OBJECTIVE\n"+l.learning_objective+"\n\nENGLISH\n"+l.explanation_en+"\n\nEVERYDAY HINDI\n"+l.explanation_hi+"\n\nVOCABULARY\n"+formatLessonText(l.vocabulary)+"\n\nEXAMPLES\n"+formatLessonText(l.examples)+"\n\nORAL QUESTIONS\n"+formatLessonText(l.oral_questions)+"\n\nINDEPENDENT PRACTICE\n"+l.independent_practice+"\n\nPARENT GUIDE · HINDI\n"+(l.parent_guidance_hi||l.parent_guidance))
    });
    document.querySelectorAll("[data-source]").forEach(b=>b.onclick=()=>openLessonSource(b.dataset.source,Number(b.dataset.sourceIndex)));
  }
  async function openLessonSource(lessonId,index){
    const lesson=state.lessons.find(x=>x.id===lessonId),source=lesson?.source_pages?.[index];
    if(!source)return;
    try{
      const s=await session();
      const response=await fetch(API+"/storage/v1/object/sign/starhopper-textbook-pages/"+source.storage_path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||"Could not open textbook page.");
      const button=document.querySelector('[data-source="'+lessonId+'"][data-source-index="'+index+'"]');
      if(button)button.outerHTML='<a class="text-button" target="_blank" rel="noopener" href="'+esc(API+"/storage/v1"+data.signedURL)+'">Open '+esc(source.title)+'</a>';
    }catch(error){toast(error.message,true)}
  }
  function renderPlanItems(){
    const weekId=$("planWeek")?.value||state.weeks[0]?.id;
    const rows=state.plan.filter(p=>p.week_id===weekId);
    $("weekPlanList").innerHTML=rows.length?rows.map(p=>{
      const topic=state.topics.find(t=>t.id===p.topic_id);
      const week=state.weeks.find(w=>w.id===p.week_id);
      const date=p.scheduled_on||(week&&dateForStudyDay(week.starts_on,p.day_of_week));
      const status=p.status==="pending"&&date&&date<today()?"missed":p.status||"pending";
      const label=p.activity_type==="math_warmup"?"Maths warm-up":(topic?.title||"Learning activity");
      return '<div class="list-item plan-item"><div><b>'+esc(date?pretty(date):"Date to be set")+' · '+esc(label)+'</b><small>'+esc(p.activity_type.replaceAll("_"," "))+' · '+Number(p.duration_minutes||20)+' min · '+esc(p.instructions||"")+' · '+esc(status)+'</small></div><div class="plan-actions"><label>Move to date<input type="date" data-move-date="'+p.id+'" value="'+esc(date||"")+'"></label><button class="text-button" data-move="'+p.id+'">Move</button><label>Repeat on<input type="date" data-repeat-date="'+p.id+'" value="'+esc(date||"")+'"></label><button class="text-button" data-repeat="'+p.id+'">Repeat</button><button class="text-button" data-missed="'+p.id+'">Mark missed</button></div></div>'
    }).join(""):'<p class="empty-state">No activities assigned to this week yet. Saving the calendar and creating a week will add a 10-minute maths warm-up and a 20-minute lesson activity on each study day.</p>';
    document.querySelectorAll("[data-move]").forEach(b=>b.onclick=()=>rescheduleActivity(b.dataset.move,document.querySelector('[data-move-date="'+b.dataset.move+'"]').value));
    document.querySelectorAll("[data-repeat]").forEach(b=>b.onclick=()=>repeatActivity(b.dataset.repeat,document.querySelector('[data-repeat-date="'+b.dataset.repeat+'"]').value));
    document.querySelectorAll("[data-missed]").forEach(b=>b.onclick=()=>markActivityMissed(b.dataset.missed));
  }
  function renderWeeks(){const setting=state.scheduleSettings;const total=setting?availableStudyWeeks(setting.official_start_date,setting.exam_period_end):0;$("weekList").innerHTML=state.weeks.length?state.weeks.map(w=>'<div class="week-row"><div><b>Week '+w.week_number+' of '+total+'</b><small class="muted"> · '+pretty(w.starts_on)+' – '+pretty(w.ends_on)+'</small></div><span class="status '+w.status+'">'+w.status.replaceAll("_"," ")+'</span></div>').join(""):'<p class="empty-state">No learning week created yet.</p>'}
  async function renderSubmissions(){$("submissionList").innerHTML=state.submissions.length?state.submissions.map(s=>{const reviews=state.reviews.filter(r=>r.submission_id===s.id);const latest=reviews[0];return '<div class="list-item"><div><b>Week submission</b><small>'+pretty(s.submitted_at.slice(0,10))+' · '+s.storage_paths.length+' photo(s)'+(latest?' · '+esc(latest.outcome.replaceAll("_"," "))+(latest.comments?' · '+esc(latest.comments):''):' · awaiting parent review')+'</small></div><span class="status submitted">submitted</span></div>'}).join(""):'<p class="empty-state">No submissions yet.</p>'}
  function renderMembers(){$("memberList").innerHTML=state.members.map(m=>'<div class="list-item"><div><b>'+esc(m.role)+'</b><small>'+esc(m.user_id===state.user.id?state.user.email:"Family member")+'</small></div></div>').join("")}
  async function loadReview(){if(state.role!=="owner"){$("reviewList").innerHTML='<div class="panel">The owner account handles weekly reviews and approvals. You can upload work from Workbook uploads.</div>';return}const subs=await select("starhopper_weekly_submissions","select=*&family_id=eq."+state.family+"&order=submitted_at.desc");state.submissions=subs;const weeks=state.weeks;$("reviewList").innerHTML=subs.length?subs.map(s=>{const w=weeks.find(x=>x.id===s.week_id);const history=state.reviews.filter(r=>r.submission_id===s.id).map(r=>'<p class="small"><b>'+esc(r.outcome.replaceAll("_"," "))+'</b> · '+pretty(r.reviewed_at.slice(0,10))+' · '+esc(r.comments||"No comment")+'</p>').join("");return '<article class="review-card"><h3>Week '+(w?.week_number||"—")+' submission</h3><div class="meta">'+pretty(s.submitted_at.slice(0,10))+' · '+s.storage_paths.length+' page(s)</div><p>'+esc(s.parent_message||"No note added.")+'</p><div class="review-history">'+(history||'<p class="small muted">No previous review yet.</p>')+'</div><div class="button-row"><button class="secondary" data-files="'+s.id+'">View photos</button><button class="outline-button" data-revise="'+s.id+'">Request revision</button><button class="secondary" data-reject="'+s.id+'">Reject submission</button><button class="primary" data-approve="'+s.id+'">Approve week</button></div><div id="photos-'+s.id+'"></div></article>'}).join(""):'<div class="panel">No work has been submitted for review yet.</div>';
    document.querySelectorAll("[data-files]").forEach(b=>b.onclick=()=>viewPhotos(subs.find(s=>s.id===b.dataset.files)));
    document.querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>decide(subs.find(s=>s.id===b.dataset.approve),"approved"));
    document.querySelectorAll("[data-revise]").forEach(b=>b.onclick=()=>decide(subs.find(s=>s.id===b.dataset.revise),"revision_required"));
    document.querySelectorAll("[data-reject]").forEach(b=>b.onclick=()=>decide(subs.find(s=>s.id===b.dataset.reject),"rejected"));
  }
  async function signedUrl(path){const s=await session();const r=await fetch(API+"/storage/v1/object/sign/starhopper-workbooks/"+path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600})});const d=await r.json();if(!r.ok)throw new Error(d.message||"Could not open photo");return API+"/storage/v1"+d.signedURL}
  async function viewPhotos(sub){const target=$("photos-"+sub.id);target.innerHTML="Loading photos…";try{const urls=await Promise.all(sub.storage_paths.map(signedUrl));target.innerHTML='<div class="button-row" style="margin-top:12px">'+urls.map((u,i)=>'<a target="_blank" rel="noopener" href="'+u+'">Open page '+(i+1)+'</a>').join(" · ")+'</div>'}catch(e){target.textContent=e.message}}
  async function decide(sub,outcome){
    const question=outcome==="approved"?"Optional approval note:":outcome==="rejected"?"Reason for rejecting this submission:":"What should be revised?";
    const comments=prompt(question,"");
    if(comments===null)return;
    try{
      await insert("starhopper_weekly_reviews",{family_id:state.family,submission_id:sub.id,reviewer_id:state.user.id,comments,outcome});
      const prior=await select("starhopper_weekly_approvals","select=id&week_id=eq."+sub.week_id+"&limit=1");
      const row={family_id:state.family,week_id:sub.week_id,approved_by:state.user.id,decision:outcome,comments,decided_at:new Date().toISOString()};
      if(prior.length)await update("starhopper_weekly_approvals","id=eq."+prior[0].id,row);else await insert("starhopper_weekly_approvals",row);
      await update("starhopper_learning_weeks","id=eq."+sub.week_id,{status:outcome==="approved"?"approved":"revision_required"});
      toast(outcome==="approved"?"Week approved. The next week can now be created.":outcome==="rejected"?"Submission rejected. Upload a corrected version; the next week stays locked.":"Revision requested.");
      await loadFamily();showView("review");
    }catch(error){toast(error.message,true)}
  }
  async function saveChapter(e){e.preventDefault();const title=$("chapterTitle").value.trim();if(!title)return;try{const rows=await insert("starhopper_chapters",{family_id:state.family,subject_id:$("subjectSelect").value,title,display_order:state.chapters.length});state.chapters.push(rows[0]);$("chapterForm").reset();fillTopics();renderTopics();toast("Chapter added.")}catch(e){toast(e.message,true)}}
  async function saveTopic(e){e.preventDefault();if(!$("chapterSelect").value){toast("Add or select a chapter first.",true);return}try{const rows=await insert("starhopper_topics",{family_id:state.family,chapter_id:$("chapterSelect").value,title:$("topicTitle").value.trim(),learning_objective:"",prerequisite_topic_id:$("topicPrerequisite").value||null,display_order:state.topics.length});state.topics.push(rows[0]);$("topicForm").reset();fillTopics();renderTopics();toast("Topic added.")}catch(e){toast(e.message,true)}}
  async function saveLesson(e){
    e.preventDefault();
    if(!state.activeTopic){toast("Choose a topic from the curriculum list first.",true);return}
    const lines=id=>$(id).value.split("\n").map(x=>x.trim()).filter(Boolean);
    const files=[...$("lessonSourceFiles").files];
    try{
      const rows=await insert("starhopper_lessons",{family_id:state.family,topic_id:state.activeTopic,title:$("lessonTitle").value.trim(),learning_objective:$("lessonObjective").value.trim(),explanation_en:$("lessonEn").value.trim(),explanation_hi:$("lessonHi").value.trim(),examples:lines("lessonExamples"),vocabulary:lines("lessonVocab"),oral_questions:lines("lessonOral"),independent_practice:$("lessonPractice").value.trim(),parent_guidance:$("lessonGuidance").value.trim(),parent_guidance_hi:[$("lessonGuidanceHi").value.trim(),SUPPORTIVE_GUIDE_HI].filter(Boolean).join("\n\n"),source_notes:$("lessonSource").value.trim(),source_pages:[]});
      const lesson=rows[0],sources=[],failed=[];
      for(const file of files){
        if(file.size>10*1024*1024||!["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type)){failed.push(file.name);continue}
        const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const path=state.family+"/"+state.user.id+"/"+lesson.id+"/"+Date.now()+"-"+safe;
        try{
          const s=await session();
          const response=await fetch(API+"/storage/v1/object/starhopper-textbook-pages/"+path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":file.type,"x-upsert":"false"},body:file});
          const data=await response.json().catch(()=>({}));
          if(!response.ok)throw new Error(data.message||"Upload failed");
          sources.push({title:file.name,storage_path:path});
        }catch(error){failed.push(file.name)}
      }
      let savedLesson=lesson;
      if(sources.length){
        const updated=await update("starhopper_lessons","id=eq."+lesson.id,{source_pages:sources});
        savedLesson=updated[0]||{...lesson,source_pages:sources};
      }
      state.lessons.unshift(savedLesson);
      $("lessonForm").reset();renderLessons();
      if(failed.length)toast("Lesson saved. Some textbook pages could not be uploaded: "+failed.join(", "),true);
      else toast("Lesson saved from the textbook source.");
    }catch(error){toast(error.message,true)}
  }
  async function saveSchedule(e){e.preventDefault();if(state.role!=="owner"){toast("Only the family owner can change the learning calendar.",true);return}const start=$("officialStartDate").value;const end=$("examPeriodEnd").value;if(!availableStudyWeeks(start,end)){toast("Choose an exam-period date on or after the start date.",true);return}try{const previousPaused=Boolean(state.scheduleSettings?.plan_paused);const rows=await api("starhopper_learning_settings?on_conflict=family_id,student_id",{method:"POST",prefer:"resolution=merge-duplicates,return=representation",body:{family_id:state.family,student_id:state.student.id,official_start_date:start,exam_period_end:end,plan_paused:$("pausePlan").checked,updated_by:state.user.id,updated_at:new Date().toISOString()}});state.scheduleSettings=Array.isArray(rows)?rows[0]:rows;if(previousPaused!==Boolean(state.scheduleSettings.plan_paused)){await insert("starhopper_activity_history",{family_id:state.family,actor_id:state.user.id,action:state.scheduleSettings.plan_paused?"paused":"resumed",details:{source:"learning_calendar"}})}toast("Learning calendar saved.");renderAll()}catch(e){toast(e.message,true)}}
  async function createWeek(){if(state.role!=="owner"){toast("Only the owner can create a week.",true);return}if(!state.scheduleSettings){toast("Set the official start date first.",true);return}if(state.scheduleSettings.plan_paused){toast("Resume the learning plan before creating a week.",true);return}const total=availableStudyWeeks(state.scheduleSettings.official_start_date,state.scheduleSettings.exam_period_end);const max=Math.max(0,...state.weeks.map(w=>w.week_number));const n=max+1;if(n>total){toast("All available study weeks are already scheduled.",true);return}const previous=state.weeks.find(w=>w.week_number===max);if(max>0&&previous?.status!=="approved"){toast("The previous week must be approved before the next week unlocks.",true);return}if(!state.topics.length){toast("Add textbook chapters and topics before generating the learning week.",true);return}const range=studyWeekRange(state.scheduleSettings.official_start_date,state.scheduleSettings.exam_period_end,n);if(!range)return;try{const weeks=await insert("starhopper_learning_weeks",{family_id:state.family,student_id:state.student.id,week_number:n,starts_on:range.startsOn,ends_on:range.endsOn,status:"planned"});const week=weeks[0];const mathSubject=state.subjects.find(s=>/math/i.test(s.name));const mathChapterIds=state.chapters.filter(c=>c.subject_id===mathSubject?.id).map(c=>c.id);const mathTopic=state.topics.find(t=>mathChapterIds.includes(t.chapter_id))||null;const topics=state.topics;const activities=[];for(let day=1;day<=6;day++){const scheduledOn=dateForStudyDay(range.startsOn,day);if(!scheduledOn||scheduledOn>range.endsOn)continue;const topic=topics[((n-1)*6+day-1)%topics.length];activities.push({family_id:state.family,week_id:week.id,topic_id:mathTopic?.id||null,day_of_week:day,activity_type:"math_warmup",instructions:"Mental maths and number sense. Begin with a simple question; move through addition, subtraction, multiplication and sharing division at a comfortable pace.",display_order:(day-1)*2,duration_minutes:10,scheduled_on:scheduledOn,status:"pending"});activities.push({family_id:state.family,week_id:week.id,topic_id:topic.id,day_of_week:day,activity_type:"lesson",instructions:"Read the lesson together in easy English and everyday Hindi. Use the guided example, oral questions and short independent practice.",display_order:(day-1)*2+1,duration_minutes:20,scheduled_on:scheduledOn,status:"pending"})}const created=await insert("starhopper_weekly_plan",activities);await insert("starhopper_activity_history",created.map(p=>({family_id:state.family,plan_item_id:p.id,actor_id:state.user.id,action:"created",new_week_id:week.id,new_scheduled_on:p.scheduled_on,details:{activity_type:p.activity_type}})));toast("Week "+n+" of "+total+" created with a 10-minute warm-up and 20-minute learning activity each study day.");await loadFamily()}catch(e){toast(e.message,true)}}
  async function savePlan(e){e.preventDefault();const week=state.weeks.find(w=>w.id===$("planWeek").value);const day=Number($("planDay").value);const topicId=$("planTopic").value||null;if($("planActivity").value!=="math_warmup"&&!topicId){toast("Choose a topic for this activity.",true);return}try{const scheduledOn=dateForStudyDay(week.starts_on,day);const rows=await insert("starhopper_weekly_plan",{family_id:state.family,week_id:week.id,topic_id:topicId,day_of_week:day,activity_type:$("planActivity").value,instructions:$("planInstructions").value,display_order:state.plan.length,duration_minutes:Number($("planDuration").value)||20,scheduled_on:scheduledOn,status:"pending"});await insert("starhopper_activity_history",{family_id:state.family,plan_item_id:rows[0].id,actor_id:state.user.id,action:"created",new_week_id:week.id,new_scheduled_on:scheduledOn});toast("Activity added to the weekly plan.");$("planForm").reset();await loadFamily()}catch(e){toast(e.message,true)}}
  async function saveStudent(e){e.preventDefault();try{await update("starhopper_students","id=eq."+state.student.id,{name:$("studentName").value.trim()});state.student.name=$("studentName").value.trim();$("sideStudent").textContent=state.student.name;toast("Student profile saved.")}catch(e){toast(e.message,true)}}
  async function inviteParent(e){e.preventDefault();try{await rpc("starhopper_add_parent_by_email",{p_family_id:state.family,p_email:$("parentEmail").value.trim()});toast("Verified parent account added.");$("parentEmail").value="";await loadFamily()}catch(e){toast(e.message,true)}}
  async function saveQuestion(e){e.preventDefault();try{const type=$("qType").value;const options=$("qOptions").value.split("\n").map(x=>x.trim()).filter(Boolean);if(type==="multiple_choice"&&options.length<2){toast("Add at least two options for a multiple-choice question.",true);return}const rows=await insert("starhopper_question_bank",{family_id:state.family,topic_id:$("wsTopic").value,question_type:type,prompt:$("qPrompt").value.trim(),options,expected_answer:$("qAnswer").value.trim(),hint:$("qHint").value,explanation:$("qExplanation").value,difficulty:Number($("wsDifficulty").value),marks:Number($("qMarks").value),active:true});state.questions.unshift(rows[0]);$("questionForm").reset();toast("Question saved to the family question bank.")}catch(e){toast(e.message,true)}}
  function makePaper(answerKey){const w=state.worksheet;if(!w)return;const questions=w.questions;const list=questions.map((q,i)=>'<div class="question"><div class="qline">'+(i+1)+'. '+esc(q.prompt)+' <span style="font-weight:400">('+esc(q.marks)+' mark'+(Number(q.marks)===1?"":"s")+')</span></div>'+(q.question_type==="multiple_choice"?'<div class="options">'+(q.options||[]).map((o,j)=>'<div>□ '+String.fromCharCode(65+j)+'. '+esc(o)+'</div>').join("")+'</div>':q.question_type==="true_false"?'<div class="options">□ True &nbsp;&nbsp;&nbsp; □ False</div>':'')+(answerKey?'<div class="answer">Answer: '+esc(q.expected_answer)+'</div>':'<div class="answer-space"></div>')+'</div>').join("");return '<article class="paper '+(answerKey?"answer-key":"")+'"><h1>'+esc(w.title)+'</h1><p class="sub">'+esc(w.subject)+' · '+esc(w.topic)+' · Grade 3 ICSE</p><div class="student-line"><span>Name: _____________________</span><span>Date: ______________</span><span>Score: ____ / '+questions.reduce((a,q)=>a+Number(q.marks||1),0)+'</span></div><p style="font-size:12px">'+esc(w.instructions)+'</p>'+list+'<div class="footer-line">StarHopper · Take your time. Show what you understand.</div></article>'}
  async function generateWorksheet(e){e.preventDefault();const topic=$("wsTopic").value;if(!topic){toast("Choose a topic first.",true);return}let qs=state.questions.filter(q=>q.topic_id===topic&&Number(q.difficulty)<=Number($("wsDifficulty").value));if(!qs.length){toast("No questions saved for this topic yet. Add questions to the bank first.",true);return}const count=Math.min(30,Math.max(1,Number($("wsCount").value)||10));qs=qs.slice(0,count);const subject=state.subjects.find(s=>s.id===$("wsSubject").value);const t=state.topics.find(t=>t.id===topic);state.worksheet={title:$("wsTitle").value,subject:subject?.name||"",topic:t?.title||"",instructions:$("wsInstructions").value,questions:qs};$("paperPreview").innerHTML=makePaper(false);$("printPreview").classList.remove("hidden");$("printWorksheet").onclick=()=>printPaper(false);$("printAnswers").onclick=()=>printPaper(true);toast("Worksheet ready. Review it, then print on A4.");}
  function printPaper(answers){$("printRoot").innerHTML=makePaper(answers);window.print()}
  async function uploadWork(e){e.preventDefault();const files=[...$("uploadFiles").files];if(!files.length)return;try{const week=$("uploadWeek").value;if(!week)throw new Error("Create a learning week first.");const paths=[];for(const file of files){if(file.size>5*1024*1024)throw new Error(file.name+" is larger than 5 MB.");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path=state.family+"/"+state.user.id+"/"+week+"/"+Date.now()+"-"+safe;const s=await session();const res=await fetch(API+"/storage/v1/object/starhopper-workbooks/"+path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":file.type,"x-upsert":"false"},body:file});if(!res.ok){const d=await res.json();throw new Error(d.message||"Upload failed")}paths.push(path)}await insert("starhopper_weekly_submissions",{family_id:state.family,week_id:week,submitted_by:state.user.id,storage_paths:paths,parent_message:$("uploadMessage").value});await update("starhopper_learning_weeks","id=eq."+week,{status:"submitted"});$("uploadForm").reset();toast("Workbook submitted for review.");await loadFamily()}catch(e){toast(e.message,true)}}
  async function buildMock(){const week=state.weeks[0];if(!week){toast("Create a week first.",true);return}const current=[...new Set(state.plan.filter(p=>p.week_id===week.id).map(p=>p.topic_id))];if(!current.length){toast("Add this week’s topics to the plan first.",true);return}const revision=[...new Set(state.performance.filter(p=>p.needs_revision&&!current.includes(p.topic_id)).sort((a,b)=>a.mastery_level-b.mastery_level).map(p=>p.topic_id))];const fallback=state.topics.map(t=>t.id).filter(id=>!current.includes(id));const revisionTopics=(revision.length?revision:fallback).slice(0,3);const currentQs=state.questions.filter(q=>current.includes(q.topic_id)).slice(0,7);const revisionQs=state.questions.filter(q=>revisionTopics.includes(q.topic_id)).slice(0,3);const chosen=[...currentQs,...revisionQs];if(!chosen.length){toast("Add questions to the question bank for this week’s topics first.",true);return}try{const created=await insert("starhopper_weekly_mock_tests",{family_id:state.family,week_id:week.id,title:"Saturday Weekly Mock Test",weekly_coverage_percent:70,revision_coverage_percent:30,status:"issued"});const counts={};currentQs.forEach(q=>counts[q.topic_id]=(counts[q.topic_id]||0)+1);revisionQs.forEach(q=>counts[q.topic_id]=(counts[q.topic_id]||0)+1);for(const id of Object.keys(counts)){await insert("starhopper_mock_test_topics",{family_id:state.family,mock_test_id:created[0].id,topic_id:id,source:current.includes(id)?"current_week":"revision",question_count:counts[id],selection_reason:current.includes(id)?"Current week coverage":"Revision priority"});}const topicNames=[...new Set(chosen.map(q=>state.topics.find(t=>t.id===q.topic_id)?.title).filter(Boolean))];state.worksheet={title:"Saturday Weekly Mock Test",subject:"Mixed subjects",topic:topicNames.join(", "),instructions:"Work independently. Read each question carefully and show your working.",questions:chosen};$("paperPreview").innerHTML=makePaper(false);$("printPreview").classList.remove("hidden");showView("worksheets");toast("Saturday mock test created. Print the paper when ready.");}catch(e){toast(e.message,true)}}
  async function rescheduleActivity(id,newDate){const item=state.plan.find(p=>p.id===id);const week=state.weeks.find(w=>newDate>=w.starts_on&&newDate<=w.ends_on);if(!item||!week){toast("Choose a date in a scheduled learning week.",true);return}const day=Math.floor((new Date(newDate+"T12:00:00")-new Date(week.starts_on+"T12:00:00"))/86400000)+1;if(day<1||day>6){toast("Choose one of the six study days in the week.",true);return}try{await rpc("starhopper_reschedule_activity",{p_plan_item_id:id,p_new_week_id:week.id,p_new_day:day,p_new_scheduled_on:newDate});toast("Activity moved. Its completion and review history stays with it.");await loadFamily()}catch(e){toast(e.message,true)}}
  async function repeatActivity(id,newDate){const week=state.weeks.find(w=>newDate>=w.starts_on&&newDate<=w.ends_on);if(!week){toast("Choose a date in a scheduled learning week.",true);return}const day=Math.floor((new Date(newDate+"T12:00:00")-new Date(week.starts_on+"T12:00:00"))/86400000)+1;if(day<1||day>6){toast("Choose one of the six study days in the week.",true);return}try{await rpc("starhopper_repeat_activity",{p_plan_item_id:id,p_new_week_id:week.id,p_new_day:day,p_new_scheduled_on:newDate});toast("A repeat activity was added.");await loadFamily()}catch(e){toast(e.message,true)}}
  async function markActivityMissed(id){const item=state.plan.find(p=>p.id===id);if(!item||item.status==="completed")return;try{await update("starhopper_weekly_plan","id=eq."+id,{status:"missed",updated_at:new Date().toISOString()});await insert("starhopper_activity_history",{family_id:state.family,plan_item_id:id,actor_id:state.user.id,action:"missed",old_week_id:item.week_id,new_week_id:item.week_id,old_scheduled_on:item.scheduled_on,new_scheduled_on:item.scheduled_on});toast("Activity marked missed. You can still move or repeat it.");await loadFamily()}catch(e){toast(e.message,true)}}
  function renderProgress(){
    const completed=state.plan.filter(p=>p.status==="completed").length;
    const missed=state.plan.filter(p=>p.status==="missed"||(p.status==="pending"&&p.scheduled_on&&p.scheduled_on<today())).length;
    const pending=Math.max(0,state.plan.length-completed-missed);
    $("progressSummary").innerHTML='<article class="stat-card"><span>Completed activities</span><strong>'+completed+'</strong></article><article class="stat-card"><span>Pending activities</span><strong>'+pending+'</strong></article><article class="stat-card"><span>Missed activities</span><strong>'+missed+'</strong></article><article class="stat-card"><span>Completed learning sessions</span><strong>'+state.sessions.filter(s=>s.completed).length+'</strong></article>';
    const rows=state.topics.map(topic=>{
      const perf=state.performance.find(p=>p.topic_id===topic.id);
      const sessions=state.sessions.filter(s=>s.topic_id===topic.id&&s.completed).length;
      const chapter=state.chapters.find(c=>c.id===topic.chapter_id);
      const subject=state.subjects.find(s=>s.id===chapter?.subject_id);
      const lesson=state.lessons.find(l=>l.topic_id===topic.id);
      return '<div class="list-item"><div><b>'+esc(subject?.name||"Subject")+' · '+esc(lesson?.title||"Lesson not added")+' · '+esc(topic.title)+'</b><small>'+sessions+' lesson session(s) · '+Number(perf?.correct||0)+' independent correct of '+Number(perf?.attempts||0)+' attempts · Easy step '+Number(perf?.current_difficulty||1)+(perf?.needs_revision?' · revisit prerequisite with a parent':'')+'</small></div></div>'
    });
    $("topicProgressList").innerHTML=rows.length?rows.join(""):'<p class="empty-state">Add curriculum topics to track learning progress.</p>';
    const history=state.history.slice(0,25);
    $("activityHistoryList").innerHTML=history.length?history.map(h=>'<div class="list-item"><div><b>'+esc(h.action.replaceAll("_"," "))+'</b><small>'+(h.old_scheduled_on?pretty(h.old_scheduled_on):"")+(h.new_scheduled_on&&h.new_scheduled_on!==h.old_scheduled_on?' → '+pretty(h.new_scheduled_on):'')+' · '+pretty(h.created_at.slice(0,10))+'</small></div></div>').join(""):'<p class="empty-state">Activity changes and completions will appear here.</p>'
  }
  async function renderAssessments(){
    $("assessmentMaterialsList").innerHTML=state.materials.length?state.materials.map(m=>{
      const label=m.material_type==="answer_sheet"?"Parent answer sheet":m.material_type==="worksheet"?"Worksheet":"Question paper";
      return '<div class="list-item"><div><b>'+esc(label)+'</b><small>'+esc(m.title)+' · Week '+(state.weeks.find(w=>w.id===m.week_id)?.week_number||"—")+' · '+pretty(m.created_at.slice(0,10))+'</small></div><button class="text-button" data-material="'+m.id+'">Open</button></div>'
    }).join(""):'<p class="empty-state">No weekly papers or worksheets uploaded yet.</p>';
    document.querySelectorAll("[data-material]").forEach(b=>b.onclick=()=>openAssessment(state.materials.find(m=>m.id===b.dataset.material)));
  }
  async function openAssessment(material){
    try{
      const buckets={answer_sheet:"starhopper-answer-sheets",question_paper:"starhopper-question-papers",worksheet:"starhopper-worksheets"};
      const bucket=buckets[material.material_type];
      if(!bucket)throw new Error("This file is unavailable.");
      const s=await session();
      const response=await fetch(API+"/storage/v1/object/sign/"+bucket+"/"+material.storage_path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||"Could not open file");
      const button=document.querySelector('[data-material="'+material.id+'"]');
      if(button)button.outerHTML='<a class="text-button" target="_blank" rel="noopener" href="'+esc(API+"/storage/v1"+data.signedURL)+'">Open file</a>';
    }catch(error){toast(error.message,true)}
  }
  async function uploadAssessment(e,type){
    e.preventDefault();
    if(state.role!=="owner"){toast("Only the family owner can upload assessment papers.",true);return}
    const fields={question_paper:["questionPaperFile","questionPaperWeek"],answer_sheet:["answerSheetFile","answerSheetWeek"],worksheet:["worksheetUploadFile","worksheetUploadWeek"]};
    const bucketByType={question_paper:"starhopper-question-papers",answer_sheet:"starhopper-answer-sheets",worksheet:"starhopper-worksheets"};
    const [fileId,weekId]=fields[type]||[];
    const file=$(fileId)?.files[0],week=$(weekId)?.value;
    if(!file||!week){toast("Choose a week and a file.",true);return}
    if(file.size>10*1024*1024){toast("Choose a file smaller than 10 MB.",true);return}
    if(!["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type)){toast("Use a PDF, JPG, PNG or WebP file.",true);return}
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
    const path=state.family+"/"+state.user.id+"/"+week+"/"+Date.now()+"-"+safe;
    try{
      const s=await session(),bucket=bucketByType[type];
      const response=await fetch(API+"/storage/v1/object/"+bucket+"/"+path,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+s.access_token,"Content-Type":file.type,"x-upsert":"false"},body:file});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.message||"Upload failed");
      const material=await insert("starhopper_weekly_materials",{family_id:state.family,student_id:state.student.id,week_id:week,material_type:type,title:file.name,storage_path:path,uploaded_by:state.user.id});
      state.materials.unshift(material[0]);renderAssessments();$(type==="answer_sheet"?"answerSheetForm":type==="worksheet"?"worksheetUploadForm":"questionPaperForm").reset();toast(type==="answer_sheet"?"Parent answer sheet uploaded privately.":type==="worksheet"?"Worksheet uploaded for the student.":"Question paper uploaded.");
    }catch(error){toast(error.message,true)}
  }
  function wireForms(){
    $("subjectSelect").addEventListener("change",()=>{fillTopics();renderTopics();state.activeTopic=null;renderLessons()});
    $("chapterSelect").addEventListener("change",()=>{renderTopics();state.activeTopic=null;renderLessons()});
    $("chapterForm").addEventListener("submit",saveChapter);$("topicForm").addEventListener("submit",saveTopic);$("lessonForm").addEventListener("submit",saveLesson);
    $("createWeek").addEventListener("click",createWeek);$("makeMock").addEventListener("click",buildMock);$("planWeek").addEventListener("change",renderPlanItems);
    $("scheduleForm").addEventListener("submit",saveSchedule);$("planForm").addEventListener("submit",savePlan);$("studentForm").addEventListener("submit",saveStudent);$("inviteForm").addEventListener("submit",inviteParent);
    $("questionForm").addEventListener("submit",saveQuestion);$("worksheetForm").addEventListener("submit",generateWorksheet);$("uploadForm").addEventListener("submit",uploadWork);
    $("questionPaperForm").addEventListener("submit",e=>uploadAssessment(e,"question_paper"));$("answerSheetForm").addEventListener("submit",e=>uploadAssessment(e,"answer_sheet"));$("worksheetUploadForm").addEventListener("submit",e=>uploadAssessment(e,"worksheet"));
    $("wsSubject").addEventListener("change",()=>{const s=$("wsSubject").value;const ch=state.chapters.filter(c=>c.subject_id===s);const tp=state.topics.filter(t=>ch.some(c=>c.id===t.chapter_id));fillSelect("wsTopic",tp,"id","title")});
  }
  document.addEventListener("DOMContentLoaded",async()=>{try{await boot();if(state.family){wireForms();showView("overview")}}catch(e){$("authGate").classList.remove("hidden");$("authMessage").textContent=e.message;console.error("StarHopper family portal:",e)}});
})();



