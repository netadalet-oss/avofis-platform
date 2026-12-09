package org.larenlex.web;
import java.io.IOException;
import java.util.*;
import javax.sql.DataSource;
import org.larenlex.core.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/** Never accepts owner identity from the client. No production profile support. */
@Service
@Profile("draft-staging")
@ConditionalOnProperty(name="larenlex.draft-staging.enabled",havingValue="true")
public final class StagingDraftService {
 private final DraftWorkflow workflow;
 public StagingDraftService(CatalogService catalog,DataSource db,@Value("${larenlex.draft-staging.database:}") String database){
  workflow=new DraftWorkflow(catalog.formDataControl().orElseThrow(()->new IllegalStateException("Pinned private inventory required")),new JdbcDraftStore(db,database));
 }
 private static String owner()throws IOException{
  var auth=SecurityContextHolder.getContext().getAuthentication();
  if(auth==null||!auth.isAuthenticated()||auth instanceof AnonymousAuthenticationToken||auth.getAuthorities().stream().noneMatch(a->a.getAuthority().equals("ROLE_ADMIN")))throw new IOException("Verified administrator required");
  return auth.getName();
 }
 public DraftWorkflow.Opened save(boolean synthetic,UUID id,int expected,DraftWorkflow.Input input)throws IOException{if(!synthetic)throw new IOException("Synthetic staging only");return workflow.save(owner(),id,expected,input);}
 public DraftWorkflow.Opened open(UUID id,Integer version)throws IOException{return workflow.open(owner(),id,version);}
 public List<DraftWorkflow.Revision> latest()throws IOException{return workflow.latest(owner());}
}
