<template>
  <div class="contact">
    <h1>Contact Page</h1>
    <p>Test form interactions and custom events on this page.</p>
    
    <section class="section">
      <h2>Contact Form</h2>
      <form @submit.prevent="handleSubmit" id="contact-form" name="contact-form">
        <div class="form-group">
          <label for="name">Full Name</label>
          <input v-model="form.name" type="text" id="name" placeholder="John Doe" required />
        </div>
        
        <div class="form-group">
          <label for="email">Email Address</label>
          <input v-model="form.email" type="email" id="email" placeholder="john@example.com" required />
        </div>
        
        <div class="form-group">
          <label for="subject">Subject</label>
          <select v-model="form.subject" id="subject" required>
            <option value="">Select a subject</option>
            <option value="general">General Inquiry</option>
            <option value="support">Technical Support</option>
            <option value="feedback">Feedback</option>
            <option value="other">Other</option>
          </select>
        </div>
        
        <div class="form-group">
          <label for="message">Message</label>
          <textarea v-model="form.message" id="message" rows="5" placeholder="Your message..." required></textarea>
        </div>
        
        <div class="form-group checkbox">
          <input v-model="form.newsletter" type="checkbox" id="newsletter" />
          <label for="newsletter">Subscribe to newsletter</label>
        </div>
        
        <button type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? 'Sending...' : 'Send Message' }}
        </button>
      </form>
      
      <div v-if="submitted" class="success-message">
        Thank you for your message! We'll get back to you soon.
      </div>
    </section>

    <section class="section">
      <h2>Quick Actions</h2>
      <div class="button-group">
        <button @click="trackEmailClick" class="secondary">
          Email Support
        </button>
        <button @click="trackPhoneClick" class="secondary">
          Call Support
        </button>
        <button @click="trackChatClick" class="secondary">
          Live Chat
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const { track } = useTelemetry()

const form = reactive({
  name: '',
  email: '',
  subject: '',
  message: '',
  newsletter: false
})

const isSubmitting = ref(false)
const submitted = ref(false)

onMounted(() => {
  track('contact_page_viewed', {
    referrer: document.referrer
  })
})

async function handleSubmit() {
  isSubmitting.value = true
  
  track('contact_form_submitted', {
    subject: form.subject,
    messageLength: form.message.length,
    newsletterOptIn: form.newsletter
  })
  
  await new Promise(resolve => setTimeout(resolve, 1000))
  
  form.name = ''
  form.email = ''
  form.subject = ''
  form.message = ''
  form.newsletter = false
  
  isSubmitting.value = false
  submitted.value = true
  
  setTimeout(() => {
    submitted.value = false
  }, 5000)
}

function trackEmailClick() {
  track('support_contact_clicked', { method: 'email' })
}

function trackPhoneClick() {
  track('support_contact_clicked', { method: 'phone' })
}

function trackChatClick() {
  track('support_contact_clicked', { method: 'chat' })
}
</script>

<style scoped>
.contact {
  max-width: 600px;
}

h1 {
  margin-bottom: 0.5rem;
  color: #2c3e50;
}

h1 + p {
  color: #666;
  margin-bottom: 2rem;
}

.section {
  margin: 2rem 0;
  padding: 1.5rem;
  background: #f9f9f9;
  border-radius: 8px;
}

.section h2 {
  margin-bottom: 1.5rem;
  font-size: 1.25rem;
}

.form-group {
  margin-bottom: 1.25rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.form-group.checkbox {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.form-group.checkbox label {
  margin-bottom: 0;
  font-weight: normal;
}

input[type="text"],
input[type="email"],
select,
textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  font-family: inherit;
}

input:focus,
select:focus,
textarea:focus {
  outline: none;
  border-color: #2196F3;
  box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.1);
}

textarea {
  resize: vertical;
  min-height: 100px;
}

button {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  background: #2196F3;
  color: white;
  cursor: pointer;
  font-size: 1rem;
  transition: background-color 0.2s;
}

button:hover:not(:disabled) {
  background: #1976D2;
}

button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

button.secondary {
  background: #607D8B;
}

button.secondary:hover {
  background: #455A64;
}

.button-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.success-message {
  margin-top: 1rem;
  padding: 1rem;
  background: #E8F5E9;
  color: #2E7D32;
  border-radius: 4px;
  border: 1px solid #A5D6A7;
}
</style>
