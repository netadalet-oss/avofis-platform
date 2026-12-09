package org.larenlex.core;
import org.junit.jupiter.api.Test;
import java.io.IOException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class DraftCodecTest {
 @Test void canonicalRoundTrip()throws Exception{
  var x=new DraftWorkflow.Input("P1/100","test-only.md","a".repeat(64),Map.of("F2","İkinci","F1","Birinci"),Map.of("test.csv",Map.of(2,"NEEDS_REVIEW",1,"OPEN")));
  byte[] b=DraftCodec.encode(x);assertEquals(x,DraftCodec.decode(b));assertArrayEquals(b,DraftCodec.encode(DraftCodec.decode(b)));assertEquals(64,DraftCodec.digest(b).length());
  assertThrows(IOException.class,()->DraftCodec.decode(Arrays.copyOf(b,b.length-1)));
  assertThrows(IOException.class,()->DraftCodec.decode(Arrays.copyOf(b,b.length+1)));
 }
 @Test void rejectsProductionDatabaseName(){assertThrows(IllegalArgumentException.class,()->new JdbcDraftStore(new org.springframework.jdbc.datasource.DriverManagerDataSource(),"postgres"));}
}
