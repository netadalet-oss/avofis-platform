package org.larenlex.web;
import com.vaadin.flow.component.button.Button;
import com.vaadin.flow.component.checkbox.Checkbox;
import com.vaadin.flow.component.combobox.ComboBox;
import com.vaadin.flow.component.grid.Grid;
import com.vaadin.flow.component.html.*;
import com.vaadin.flow.component.orderedlayout.VerticalLayout;
import com.vaadin.flow.component.select.Select;
import com.vaadin.flow.component.textfield.*;
import com.vaadin.flow.router.Route;
import jakarta.annotation.security.RolesAllowed;
import org.larenlex.core.*;
import org.springframework.beans.factory.ObjectProvider;
import java.io.IOException;
import java.util.*;

@Route("admin-form-data-control") @RolesAllowed("ADMIN")
public final class FormDataControlView extends VerticalLayout {
 private record ControlRow(int number,List<String> cells){}
 private final ComboBox<String> service=new ComboBox<>("Hizmet");
 private final ComboBox<PrivateInventory.Document> form=new ComboBox<>("Form");
 private final ComboBox<PrivateInventory.Document> control=new ComboBox<>("Kontrol eki");
 private final VerticalLayout fields=new VerticalLayout(),controlPanel=new VerticalLayout();
 private final TextArea source=readOnly("Özgün form"),preview=readOnly("Hazırlanan taslak");
 private final Paragraph status=new Paragraph();
 private final Map<String,TextArea> values=new LinkedHashMap<>();
 private final Map<String,Map<Integer,String>> controlStates=new HashMap<>();
 private FormDataControl.Template template;
 private UUID loadedId;private int loadedVersion;
 private static TextArea readOnly(String label){var area=new TextArea(label);area.setReadOnly(true);area.setWidthFull();area.setMinHeight("250px");return area;}
 public FormDataControlView(CatalogService catalog,ObjectProvider<StagingDraftService> stagingProvider){
  add(new Anchor("/catalog","← Kaynak envanteri"),new H1("Form, veri ve kontrol çalışma alanı"),new Paragraph("Yetkili teknik hazırlık. Yalnız sentetik veri kullanın. Aday alanların hukukî zorunluluğu incelenmemiştir; resmî gönderim ve hukukî onay kapalıdır."));
  var optional=catalog.formDataControl();if(optional.isEmpty()){add(new Paragraph("Özel kaynak paketi bağlı değil."));return;}var engine=optional.get();
  var titles=new LinkedHashMap<String,String>();catalog.all("cards").forEach(m->titles.put(m.get("id"),m.get("title")));
  service.setItems(titles.keySet());service.setItemLabelGenerator(id->id+" — "+titles.get(id));service.setWidthFull();
  form.setItemLabelGenerator(d->d.path().substring(d.path().lastIndexOf('/')+1)+(d.status().equals("UNRESOLVED")?" — özgün dosya eksik":""));form.setWidthFull();
  control.setItemLabelGenerator(d->d.path().substring(d.path().lastIndexOf('/')+1));control.setWidthFull();
  service.addValueChangeListener(e->{form.clear();control.clear();fields.removeAll();controlPanel.removeAll();values.clear();controlStates.clear();template=null;loadedId=null;loadedVersion=0;source.clear();preview.clear();status.setText("");if(e.getValue()==null){form.setItems(List.of());control.setItems(List.of());}else{form.setItems(engine.documents(e.getValue(),"form"));control.setItems(engine.documents(e.getValue(),"annex"));}});
  form.addValueChangeListener(e->{fields.removeAll();values.clear();control.clear();controlStates.clear();template=null;loadedId=null;loadedVersion=0;source.clear();preview.clear();status.setText("");if(e.getValue()==null)return;try{var d=e.getValue();template=engine.template(service.getValue(),d.path());source.setValue(template.text());for(var s:template.slots()){var a=new TextArea(s.id()+" · Satır "+s.line()+" · ["+s.sourceText()+"]");a.setWidthFull();a.setMaxLength(8000);values.put(s.id(),a);fields.add(a);}status.setText(template.slots().size()+" kaynak alanı; zorunluluk doğrulaması açık.");}catch(IOException ex){status.setText("Özgün form doğrulanamadı veya karantinada.");}});
  control.addValueChangeListener(e->{controlPanel.removeAll();if(e.getValue()==null)return;try{var c=engine.control(service.getValue(),e.getValue().path());if(c.rows().isEmpty()){var raw=readOnly("Özgün kontrol metni");raw.setValue(c.text());controlPanel.add(raw);}else{var grid=new Grid<ControlRow>();var h=c.rows().getFirst();for(int i=0;i<h.size();i++){final int index=i;grid.addColumn(row->row.cells().get(index)).setHeader(h.get(i)).setAutoWidth(true).setResizable(true);}var rows=new ArrayList<ControlRow>();for(int i=1;i<c.rows().size();i++)rows.add(new ControlRow(i,c.rows().get(i)));String path=e.getValue().path();grid.addComponentColumn(row->{var choice=new Select<String>();choice.setItems("OPEN","OBSERVED","NEEDS_REVIEW");choice.setValue(controlStates.getOrDefault(path,Map.of()).getOrDefault(row.number(),"OPEN"));choice.addValueChangeListener(change->{if(change.getValue()!=null&&template!=null)controlStates.computeIfAbsent(path,p->new HashMap<>()).put(row.number(),change.getValue());});choice.setEnabled(template!=null);return choice;}).setHeader("Teknik gözlem");grid.setItems(rows);grid.setWidthFull();controlPanel.add(new Paragraph(rows.size()+" özgün veri satırı. Gözlem hukukî kontrol onayı değildir."),grid);}}catch(IOException ex){controlPanel.add(new Paragraph("Kontrol kaynağı doğrulanamadı."));}});
  var prepare=new Button("Taslağı hazırla",e->{if(template==null)return;try{var result=engine.draft(service.getValue(),template.source().path(),template.source().sha256(),fieldValues());preview.setValue(result.text());status.setText(result.filled()+"/"+result.total()+" alan dolduruldu. Bu belge yalnız taslaktır; resmî gönderim yapılmadı.");}catch(IOException ex){preview.clear();status.setText("Alan veya kaynak doğrulaması başarısız.");}});
  var reset=new Button("Yeni taslak / temizle",e->{values.values().forEach(TextArea::clear);control.clear();controlStates.clear();preview.clear();loadedId=null;loadedVersion=0;status.setText("Oturum taslağı temizlendi. Önceki kayıtlar korunur.");});
  add(service,form,source,fields,prepare,reset,status,preview,new H2("İlgili delil, mevzuat ve kontrol ekleri"),control,controlPanel);
  var staging=stagingProvider.getIfAvailable();
  if(staging==null){add(new Paragraph("Kalıcı kayıt kapalı — ayrı PostgreSQL test profili ve doğrulanmış IAM gerekli."));return;}
  var synthetic=new Checkbox("Yalnız sentetik test verisi kullandığımı teyit ediyorum");
  var identity=new TextField("Kayıt kimliği");identity.setWidthFull();
  var revision=new IntegerField("Açılacak revizyon (boş = son sürüm)");revision.setMin(1);
  var list=readOnly("Yetkili oturumun kayıtları");
  var save=new Button("Yeni revizyon kaydet",e->{if(template==null)return;try{var input=new DraftWorkflow.Input(service.getValue(),template.source().path(),template.source().sha256(),fieldValues(),controlStates);var result=staging.save(synthetic.getValue(),loadedId,loadedVersion,input);loadedId=result.revision().id();loadedVersion=result.revision().version();identity.setValue(loadedId.toString());revision.setValue(loadedVersion);preview.setValue(result.draft().text());status.setText("Sentetik test revizyonu "+loadedVersion+" kaydedildi.");}catch(IOException|RuntimeException ex){status.setText("Kayıt reddedildi; yetki, test profili, kaynak veya revizyon çakışması.");}});
  var open=new Button("Kayıtlı revizyonu aç",e->{try{var result=staging.open(UUID.fromString(identity.getValue()),revision.getValue());var input=result.revision().input();service.setValue(input.service());var doc=engine.documents(input.service(),"form").stream().filter(d->d.path().equals(input.path())).findFirst().orElseThrow();form.setValue(doc);if(template==null)throw new IOException("Source unavailable");values.values().forEach(TextArea::clear);control.clear();controlStates.clear();input.values().forEach((k,v)->values.get(k).setValue(v));input.controls().forEach((k,v)->controlStates.put(k,new HashMap<>(v)));loadedId=result.revision().id();loadedVersion=result.revision().version();revision.setValue(loadedVersion);preview.setValue(result.draft().text());status.setText("Revizyon "+loadedVersion+" açıldı. Eski revizyon üzerinden kayıt çakışırsa reddedilir.");}catch(IOException|RuntimeException ex){loadedId=null;loadedVersion=0;preview.clear();status.setText("Kayıt açılamadı.");}});
  var refresh=new Button("Kayıtlarımı listele",e->{try{var rows=staging.latest();list.setValue(String.join("\n",rows.stream().map(r->r.id()+" | "+r.input().service()+" | v"+r.version()).toList()));}catch(IOException|RuntimeException ex){list.clear();status.setText("Kayıt listesi açılamadı.");}});
  add(new H2("PostgreSQL sentetik test kaydı"),synthetic,identity,revision,save,open,refresh,list);
 }
 private Map<String,String> fieldValues(){var filled=new HashMap<String,String>();values.forEach((k,v)->filled.put(k,v.getValue()));return filled;}
}
