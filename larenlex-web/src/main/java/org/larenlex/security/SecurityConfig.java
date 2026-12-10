package org.larenlex.security;
import org.larenlex.web.LoginView;
import org.springframework.context.annotation.*;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.core.userdetails.*;
import com.vaadin.flow.spring.security.VaadinSecurityConfigurer;

// Public read-only metadata and visitor static assets only. Private routes retain server-side checks.
@Configuration @EnableWebSecurity
public class SecurityConfig {
 @Bean @Order(1) SecurityFilterChain publicReadOnly(HttpSecurity http) throws Exception {
  http.securityMatcher("/api/public/v1/services","/api/public/v1/services/**","/portal/**")
    .authorizeHttpRequests(a -> a.requestMatchers(HttpMethod.GET,"/**").permitAll()
       .requestMatchers(HttpMethod.HEAD,"/**").permitAll().anyRequest().denyAll())
    .exceptionHandling(e -> e.authenticationEntryPoint((request,response,error) -> response.setStatus(401))
       .accessDeniedHandler((request,response,error) -> response.setStatus(403)))
    .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
    .requestCache(c -> c.disable());
  return http.build();
 }
 @Bean @Order(2) SecurityFilterChain chain(HttpSecurity http) throws Exception {
  http.authorizeHttpRequests(a -> a.requestMatchers("/secure-admin","/admin-form-data-control","/module-screens/**","/module-design/**").hasRole("ADMIN")
    .requestMatchers("/secure-finance").hasAnyRole("FINANCE","ADMIN"));
  http.with(VaadinSecurityConfigurer.vaadin(), c -> c.loginView(LoginView.class));
  return http.build();
 }
 @Bean UserDetailsService noUnverifiedUsers(){
  return name -> {throw new UsernameNotFoundException("External IAM not configured");};
 }
}
