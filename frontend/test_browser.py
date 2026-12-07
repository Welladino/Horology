"""Exercise the shipped HTML against an in-browser Apps Script RPC double."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright, expect

bundle = Path(__file__).resolve().parents[1] / "google_appscript/pipeline-decisions/src/Workspace.html"
mock = """
window.calls = [];
window.setInterval = (fn) => {window.statusTick=fn; return 1};
window.failStatus=false;
const item={ID:'41',Title:'Test item',Status:'Researching','Agent status':'Ready','Agent type':'Claude Code','Run location':'Local',URL:'https://example.org/evidence','Summary / Why':'First paragraph.\\n\\nSecond paragraph with a verylongunbrokensheetvalue1234567890123456789012345678901234567890.','Next step / Research question':'Check the sources.\\nThen draft the report.','Current decision ID':'7'};
const review={id:'7',title:'Calendar',editable:true,question:'Choose cadence?',version:'v1',options:[],links:[],proposal:'Publish on alternate Fridays.\\n\\nAllow time for editing.',reason:'This gives each piece time.\\nThen review performance.'};
let request=null;
const rpc={
 getWorkspaceKnowledge:()=>({nodes:[{id:'item:41',type:'item',pipelineId:'41',label:'Test item'},
 {id:'decision:7',type:'decision',recordId:'7',label:'Calendar'},
 {id:'document:12',type:'document',documentType:'Research',label:'Evidence document',url:'https://example.org/evidence'}],
 edges:[{source:'decision:7',target:'item:41',label:'Decision for'},
 {source:'document:12',target:'item:41',label:'Document for'},
 {source:'decision:7',target:'document:12',label:'Supported by'}],warnings:[]}),
 getPipelineOverview:()=>({rows:[item]}), getPipelineItem:id=>id==='44'?{ID:'44',Title:'New research',Domain:'Product',Status:'Inbox',Stage:'Stage 0','Agent status':'No action','Agent type':'Unassigned'}:item,
 getPipelineFormData:()=>({domains:{Product:[],Editorial:['Studio']},options:{Type:['Idea','Research','Plan','Feature']}}),
 addPipelineItemFromWeb:()=>({id:'44',title:'New research',stage:'Stage 0',status:'Inbox'}),
 getLocalRunStatus:()=>{if(window.failStatus) throw Error('offline');return {enabled:true,online:false,request}},
 requestLocalRun:()=>({enabled:true,online:false,request:request={state:'queued'}}),
 getReviewDashboard:()=>({pending:[review],recent:[]}),getDecisionReview:()=>review,
 submitDecisionReview:()=>({saved:true,applied:false,warning:'Decision saved. Pipeline update pending.'})
};
window.testItem=item; window.setRequest=(r)=>{request=r};
window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){
  return new Proxy({}, {get(_,name){return (...args)=>{calls.push([name,...args]);
    setTimeout(()=>{try{ok(rpc[name](...args))}catch(e){fail(e)}},40)}}})
}}}}}};
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium") or ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" if Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome").exists() else None),args=["--no-sandbox"])
    for width in (1366, 390):
        page = browser.new_page(viewport={"width":width,"height":850})
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.evaluate(mock)
        page.set_content(bundle.read_text())
        page.get_by_role("button",name="Open workspace menu").hover()
        expect(page.get_by_role("dialog",name="Workspace menu")).to_be_visible()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog",name="Workspace menu")).to_have_count(0)
        def navigate(name):
            page.get_by_role("button",name="Open workspace menu").click()
            expect(page.get_by_role("dialog",name="Workspace menu")).to_be_visible()
            page.get_by_role("navigation",name="Workspace navigation").get_by_role("button",name=name,exact=True).click()
            expect(page.get_by_role("dialog",name="Workspace menu")).to_have_count(0)
        page.get_by_label("Filter pipeline").select_option("Awaiting decision")
        expect(page.get_by_role("heading", name="No matching records")).to_be_visible()
        page.get_by_role("button",name="Clear filters").click()
        page.get_by_label("Filter pipeline").select_option("Ready to run")
        expect(page.get_by_role("button",name="Test item",exact=False)).to_be_visible()
        page.get_by_role("button",name="Test item",exact=False).click()
        for heading in ("Work progress", "Agent run", "Decision needed"):
            expect(page.get_by_role("heading",name=heading,exact=True)).to_be_visible()
        assert page.locator(".sheet-text").first.evaluate("el=>getComputedStyle(el).whiteSpace") == "pre-line"
        assert "Second paragraph" in page.locator(".sheet-text").first.inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        expect(page.get_by_text("Worker offline")).to_be_visible()
        expect(page.get_by_role("link",name="Evidence")).to_have_attribute("href","https://example.org/evidence")
        page.get_by_role("button",name="Request run").evaluate("(el)=>{el.click();el.click()}")
        expect(page.get_by_role("heading",name="Queued",exact=True)).to_be_visible()
        page.evaluate("window.setRequest({state:'review',closed:true,runId:'R-9',message:'Run record: done'}); window.statusTick()")
        expect(page.get_by_role("heading",name="Review outcome",exact=True)).to_be_visible()
        expect(page.get_by_role("button",name="Request run")).to_be_enabled()
        page.evaluate("window.failStatus=true; window.statusTick()")
        expect(page.get_by_text("Could not refresh run status.",exact=False)).to_be_visible()
        expect(page.get_by_role("heading",name="Review outcome",exact=True)).to_be_visible()
        page.evaluate("window.failStatus=false")
        navigate("Decisions")
        page.get_by_role("button",name="Calendar",exact=False).click()
        page.get_by_label("Outcome").select_option("accepted")
        assert page.locator(".decision-form select").count() == 2, page.locator(".decision-form").inner_text()
        page.get_by_label("Option",exact=True).select_option("PROPOSAL")
        assert page.locator(".decision-layout .sheet-text").first.evaluate("el=>getComputedStyle(el).whiteSpace") == "pre-line"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.get_by_role("button",name="Save decision").evaluate("(el)=>{el.click();el.click()}")
        expect(page.get_by_text("Decision saved. Pipeline update pending.")).to_be_visible()
        calls=page.evaluate("calls")
        assert [c for c in calls if c[0]=='requestLocalRun']==[['requestLocalRun','41','']]
        assert [c for c in calls if c[0]=='submitDecisionReview']==[['submitDecisionReview',{
            'decisionId':'7','action':'accepted','version':'v1','optionCode':'PROPOSAL',
            'wording':'Publish on alternate Fridays.\n\nAllow time for editing.','note':''}]]
        page.evaluate("window.testItem['Agent type']='Codex'; window.setRequest(null)")
        navigate("Pipeline")
        page.get_by_role("button",name="Test item",exact=False).click()
        expect(page.get_by_text("Codex",exact=True)).to_be_visible()
        expect(page.get_by_role("button",name="Request run")).to_be_enabled()
        navigate("Knowledge")
        expect(page.get_by_role("heading",name="Knowledge",exact=True)).to_be_visible()
        page.get_by_role("button",name="Documents",exact=True).click()
        expect(page.get_by_role("heading",name="Research",exact=True)).to_be_visible()
        assert page.get_by_text("supersedes").count()==0
        page.get_by_role("button",name="Work",exact=True).click()
        expect(page.get_by_role("group",name="Connected record map")).to_be_visible()
        page.get_by_role("button",name="List",exact=True).click()
        page.get_by_role("button",name="Document for Evidence document document:12",exact=True).click()
        expect(page.get_by_role("link",name="Open source")).to_have_attribute("href","https://example.org/evidence")
        page.get_by_role("searchbox",name="Find a record").fill("Calendar")
        page.get_by_role("button",name="Decisions · decision:7 Calendar",exact=True).click()
        page.get_by_role("button",name="Open decision",exact=True).click()
        expect(page.get_by_role("heading",name="Calendar",exact=True)).to_be_visible()
        navigate("Knowledge")
        expect(page.get_by_role("group",name="Connected record map")).to_be_visible()
        navigate("Pipeline")
        page.get_by_role("button",name="New item",exact=True).click()
        page.get_by_label("Title",exact=True).fill("New research")
        page.get_by_label("Domain",exact=True).select_option("Product")
        page.get_by_label("Work type",exact=True).select_option("Research")
        page.get_by_role("button",name="Add item").click()
        expect(page.get_by_role("heading",name="New research",exact=True)).to_be_visible()
        capture=[c for c in page.evaluate("calls") if c[0]=='addPipelineItemFromWeb']
        assert len(capture)==1 and capture[0][1]['Agent status']=='No action' and capture[0][1]['Agent type']=='Unassigned'
        assert not [c for c in page.evaluate("calls") if c[0]=='requestLocalRun' and c[1]=='44']
        page.screenshot(path=f"/private/tmp/horology-workspace-{width}.png",full_page=True)
        assert not errors, errors
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.close()
    fixture=browser.new_page()
    fixture.set_content(bundle.read_text())
    expect(fixture.get_by_text("Fixture preview")).to_be_visible()
    fixture.get_by_role("button",name="Evaluate the autumn collection",exact=False).click()
    expect(fixture.get_by_text("Worker offline")).to_be_visible()
    browser.close()
print("Desktop and mobile bundle flows passed, including fixture mode and duplicate submissions.")
