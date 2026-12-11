package org.larenlex.core;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;
@EnabledIfEnvironmentVariable(named="LLX_DRAFT_TEST_URL",matches="jdbc:postgresql:.*")
class JdbcDraftStoreStagingTest {
 @Test void isolationAndConcurrentRevision()throws Exception{
  var ds=new DriverManagerDataSource(System.getenv("LLX_DRAFT_TEST_URL"),System.getenv("LLX_DRAFT_TEST_USER"),System.getenv("LLX_DRAFT_TEST_PASSWORD"));
  var store=new JdbcDraftStore(ds,System.getenv("LLX_DRAFT_TEST_DATABASE"));
  String a="synthetic-"+UUID.randomUUID(),b="synthetic-"+UUID.randomUUID(),hash="a".repeat(64);
  // Adapter-only fixture; does not assert real source validation.
  var input=new DraftWorkflow.Input("P1/100","fixture-only.md",hash,Map.of("F1","SENTETIK"),Map.of());
  var first=store.append(a,null,0,input,hash);assertEquals(1,first.version());assertEquals(input,store.read(a,first.id(),1).input());
  assertNull(store.read(b,first.id(),null));assertTrue(store.latest(b).isEmpty());assertThrows(IOException.class,()->store.append(b,first.id(),1,input,hash));
  try(var executor=Executors.newVirtualThreadPerTaskExecutor()){
   Callable<Boolean> attempt=()->{try{store.append(a,first.id(),1,input,hash);return true;}catch(IOException rejected){return false;}};
   var results=executor.invokeAll(List.of(attempt,attempt));assertNotEquals(results.get(0).get(),results.get(1).get());
  }
  assertEquals(2,store.read(a,first.id(),null).version());assertEquals(1,store.read(a,first.id(),1).version());
  assertThrows(IOException.class,()->store.append(a,first.id(),1,input,hash));
  assertThrows(IOException.class,()->store.append(a,first.id(),2,new DraftWorkflow.Input("P1/101","other.md",hash,Map.of(),Map.of()),hash));
 }
}
