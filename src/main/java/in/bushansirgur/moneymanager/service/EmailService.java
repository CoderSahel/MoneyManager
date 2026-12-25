package in.bushansirgur.moneymanager.service;

import in.bushansirgur.moneymanager.exception.ApiException;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromEmail;
    @Getter
    private final boolean enabled;

    public EmailService(JavaMailSender mailSender, @Value("${app.mail.from}") String fromEmail,
                        @Value("${app.mail.enabled}") boolean enabled) {
        this.mailSender = mailSender;
        this.fromEmail = fromEmail;
        this.enabled = enabled;
    }

    /** Sends an HTML email. Escape any user text in the body first. */
    public void sendEmail(String to, String subject, String htmlBody) {
        send(to, subject, htmlBody, true, null, null);
    }

    public void sendEmailWithAttachment(String to, String subject, String body, byte[] attachment, String filename) {
        send(to, subject, body, false, attachment, filename);
    }

    private void send(String to, String subject, String body, boolean html, byte[] attachment, String filename) {
        if (!enabled) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Email is not set up on this server");
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, attachment != null, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(body, html);
            if (attachment != null) {
                helper.addAttachment(filename, new ByteArrayResource(attachment));
            }
            mailSender.send(message);
        } catch (MessagingException e) {
            throw new IllegalStateException("Could not build the email", e);
        }
    }
}
