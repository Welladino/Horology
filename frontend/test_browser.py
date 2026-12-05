"""Exercise the shipped HTML against an in-browser Apps Script RPC double."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright, expect

bundle = Path(__file__).resolve().parents[1] / "google_appscript/pipeline-decisions/src/Workspace.html"
mock = """
window.calls = [];
window.setInterval = (fn) => {window.statusTick=fn; return 1};
window.failStatus=false;
const item={ID:'41',Title:'Test item',Status:'Researching','Agent status':'Ready','Agent type':'Claude Code','Run location':'Local',URL:'https://example.org/evidence'};
const review={id:'7',title:'Calendar',editable:true,question:'Choose cadence?',version:'v1',options:[],links:[],proposal:'Publish on alternate Fridays.'};
let request=null;
const rpc={
 getWorkspaceKnowledge:()=>({nodes:[{id:'item:41',type:'item',pipelineId:'41',label:'Test item'},
 {id:'decision:7',type:'decision',recordId:'7',label:'Calendar'},
 {id:'document:12',type:'document',label:'Evidence document',url:'https://example.org/evidence'}],
 edges:[{source:'decision:7',target:'item:41',label:'Decision for'},
 {source:'document:12',target:'item:41',label:'Document for'},
 {source:'decision:7',target:'document:12',label:'Supported by'}],warnings:[]}),
 getPipelineOverview:()=>({rows:[item]}), getPipelineItem:()=>item,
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
        page.get_by_label("Filter pipeline").select_option("Awaiting decision")
        expect(page.get_by_role("heading", name="No matching records")).to_be_visible()
        page.get_by_role("button",name="Clear filters").click()
        page.get_by_role("button",name="Test item",exact=False).click()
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
        page.get_by_role("button",name="Decisions",exact=True).click()
        page.get_by_role("button",name="Calendar",exact=False).click()
        page.get_by_label("Outcome").select_option("accepted")
        page.get_by_label("Option",exact=True).select_option("PROPOSAL")
        page.get_by_role("button",name="Save decision").evaluate("(el)=>{el.click();el.click()}")
        expect(page.get_by_text("Decision saved. Pipeline update pending.")).to_be_visible()
        calls=page.evaluate("calls")
        assert [c for c in calls if c[0]=='requestLocalRun']==[['requestLocalRun','41','']]
        assert [c for c in calls if c[0]=='submitDecisionReview']==[['submitDecisionReview',{
            'decisionId':'7','action':'accepted','version':'v1','optionCode':'PROPOSAL',
            'wording':'Publish on alternate Fridays.','note':''}]]
        page.evaluate("window.testItem['Agent type']='Codex'; window.setRequest(null)")
        page.get_by_role("button",name="Pipeline",exact=True).click()
        page.get_by_role("button",name="Test item",exact=False).click()
        expect(page.get_by_role("heading",name="Codex",exact=True)).to_be_visible()
        expect(page.get_by_role("button",name="Request run")).to_be_enabled()
        page.get_by_role("button",name="Knowledge",exact=True).click()
        expect(page.get_by_role("heading",name="Knowledge",exact=True)).to_be_visible()
        expect(page.get_by_role("group",name="Connected record map")).to_be_visible()
        page.get_by_role("button",name="List",exact=True).click()
        page.get_by_role("button",name="Document for Evidence document document:12",exact=True).click()
        expect(page.get_by_role("link",name="Open source")).to_have_attribute("href","https://example.org/evidence")
        page.get_by_role("searchbox",name="Find a record").fill("Calendar")
        page.get_by_role("button",name="Decisions · decision:7 Calendar",exact=True).click()
        page.get_by_role("button",name="Open decision",exact=True).click()
        expect(page.get_by_role("heading",name="Calendar",exact=True)).to_be_visible()
        page.get_by_role("button",name="Knowledge",exact=True).click()
        expect(page.get_by_role("group",name="Connected record map")).to_be_visible()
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
