"""Exercise the shipped HTML against an in-browser Apps Script RPC double."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright, expect

bundle = Path(__file__).resolve().parents[1] / "src/Workspace.html"
mock = """
window.calls = [];
const item={ID:'41',Title:'Test item',Status:'Researching','Agent status':'Ready','Agent type':'Claude Code','Run location':'Local',URL:'https://example.org/evidence'};
const review={id:'7',title:'Calendar',editable:true,question:'Choose cadence?',version:'v1',options:[],links:[],proposal:'Publish on alternate Fridays.'};
let request=null;
const rpc={
 getPipelineOverview:()=>({rows:[item]}), getPipelineItem:()=>item,
 getLocalRunStatus:()=>({enabled:true,online:false,request}),
 requestLocalRun:()=>({enabled:true,online:false,request:request={state:'queued'}}),
 getReviewDashboard:()=>({pending:[review],recent:[]}),getDecisionReview:()=>review,
 submitDecisionReview:()=>({saved:true,applied:false,warning:'Decision saved. Pipeline update pending.'})
};
window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){
  return new Proxy({}, {get(_,name){return (...args)=>{calls.push([name,...args]);
    setTimeout(()=>{try{ok(rpc[name](...args))}catch(e){fail(e)}},40)}}})
}}}}}};
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--no-sandbox"])
    for width in (1366, 390):
        page = browser.new_page(viewport={"width":width,"height":850})
        errors = []
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.evaluate(mock)
        page.set_content(bundle.read_text())
        page.get_by_role("button",name="Test item",exact=False).click()
        expect(page.get_by_text("Worker offline")).to_be_visible()
        expect(page.get_by_role("link",name="Evidence")).to_have_attribute("href","https://example.org/evidence")
        page.get_by_role("button",name="Request run").evaluate("(el)=>{el.click();el.click()}")
        expect(page.get_by_text("Request · queued")).to_be_visible()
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
