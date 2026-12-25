package in.bushansirgur.moneymanager;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.bushansirgur.moneymanager.repository.ProfileRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:test")
@AutoConfigureMockMvc
class MoneyManagerApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired ProfileRepository profiles;

    private MvcResult call(HttpMethod method, String path, String token, String body) throws Exception {
        var request = request(method, path).contentType(MediaType.APPLICATION_JSON);
        if (body != null) request.content(body);
        if (token != null) request.header("Authorization", "Bearer " + token);
        return mvc.perform(request).andReturn();
    }

    private int status(HttpMethod method, String path, String token, String body) throws Exception {
        return call(method, path, token, body).getResponse().getStatus();
    }

    private JsonNode read(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }

    private String newEmail() {
        return UUID.randomUUID() + "@example.test";
    }

    private int register(String email, String extra) throws Exception {
        return status(HttpMethod.POST, "/register", null,
                "{" + extra + "\"fullName\":\"Test\",\"email\":\"" + email + "\",\"password\":\"password-1\"}");
    }

    private String login(String email) throws Exception {
        return read(call(HttpMethod.POST, "/login", null,
                "{\"email\":\"" + email + "\",\"password\":\"password-1\"}")).get("token").asText();
    }

    private String newUser() throws Exception {
        String email = newEmail();
        assertEquals(201, register(email, ""));
        return login(email);
    }

    private long category(String token, String type) throws Exception {
        return read(call(HttpMethod.POST, "/categories", token,
                "{\"name\":\"" + UUID.randomUUID() + "\",\"type\":\"" + type + "\"}")).get("id").asLong();
    }

    private String entry(long category, String amount) {
        return "{\"name\":\"Item\",\"categoryId\":" + category + ",\"amount\":" + amount + "}";
    }

    @Test
    void registrationCannotOverwriteAnotherAccount() throws Exception {
        String victim = newEmail();
        register(victim, "");
        Long id = profiles.findByEmail(victim).orElseThrow().getId();
        register(newEmail(), "\"id\":" + id + ",");
        assertEquals(victim, profiles.findById(id).orElseThrow().getEmail());
    }

    @Test
    void duplicateEmailIsRejectedWhateverItsCase() throws Exception {
        String email = newEmail();
        assertEquals(201, register(email, ""));
        assertEquals(409, register(email.toUpperCase(), ""));
    }

    @Test
    void badLoginsAndTokensAnswer401() throws Exception {
        assertEquals(401, status(HttpMethod.GET, "/profile", null, null));
        assertEquals(401, status(HttpMethod.GET, "/profile", "junk", null));
        assertEquals(401, status(HttpMethod.POST, "/login", null,
                "{\"email\":\"nobody@example.test\",\"password\":\"password-1\"}"));
    }

    @Test
    void passwordIsNeverReturned() throws Exception {
        assertFalse(call(HttpMethod.GET, "/profile", newUser(), null).getResponse().getContentAsString()
                .contains("password"));
    }

    @Test
    void dashboardAddsUpIncomeAndExpenses() throws Exception {
        String token = newUser();
        assertEquals(201, status(HttpMethod.POST, "/incomes", token, entry(category(token, "income"), "1000")));
        assertEquals(201, status(HttpMethod.POST, "/expenses", token, entry(category(token, "expense"), "250.50")));
        JsonNode dashboard = read(call(HttpMethod.GET, "/dashboard", token, null));
        assertEquals(749.50, dashboard.get("totalBalance").asDouble());
        assertEquals(2, dashboard.get("recentTransactions").size());
    }

    @Test
    void usersCannotTouchEachOthersData() throws Exception {
        String owner = newUser();
        String other = newUser();
        long category = category(owner, "expense");
        assertEquals(404, status(HttpMethod.POST, "/expenses", other, entry(category, "10")));
        long id = read(call(HttpMethod.POST, "/expenses", owner, entry(category, "10"))).get("id").asLong();
        assertEquals(404, status(HttpMethod.DELETE, "/expenses/" + id, other, null));
        assertEquals(204, status(HttpMethod.DELETE, "/expenses/" + id, owner, null));
    }

    @Test
    void invalidEntriesAreRejected() throws Exception {
        String token = newUser();
        assertEquals(400, status(HttpMethod.POST, "/expenses", token, entry(category(token, "expense"), "-5")));
        assertEquals(400, status(HttpMethod.POST, "/expenses", token, entry(category(token, "income"), "5")));
    }

    @Test
    void filterWorksWithoutDatesAndChecksTheSortField() throws Exception {
        String token = newUser();
        status(HttpMethod.POST, "/expenses", token, entry(category(token, "expense"), "10"));
        assertEquals(1, read(call(HttpMethod.POST, "/filter", token, "{\"type\":\"expense\"}")).size());
        assertEquals(400, status(HttpMethod.POST, "/filter", token,
                "{\"type\":\"expense\",\"sortField\":\"profile.password\"}"));
    }

    @Test
    void excelDownloadIsAnXlsxFile() throws Exception {
        byte[] file = call(HttpMethod.GET, "/excel/download/income", newUser(), null).getResponse().getContentAsByteArray();
        assertEquals("PK", new String(file, 0, 2));
    }
}
